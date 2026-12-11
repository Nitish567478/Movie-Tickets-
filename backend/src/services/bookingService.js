import ApiError from '../utils/ApiError.js';
import runInTransaction from '../utils/transaction.js';
import eventRepository from '../repositories/eventRepository.js';
import bookingRepository from '../repositories/bookingRepository.js';
import seatRepository from '../repositories/seatRepository.js';
import {
  calculateSeatsTotal,
  syncEventAvailableSeats,
} from './seatService.js';

export function calculateBookingTotal(ticketPrice, tickets) {
  return Math.round(ticketPrice * tickets * 100) / 100;
}

export function canBookEvent(event, tickets, now = new Date()) {
  if (!event) {
    return { ok: false, statusCode: 404, message: 'Event not found' };
  }
  if (new Date(event.startsAt) <= now) {
    return {
      ok: false,
      statusCode: 409,
      message: 'Cannot book tickets for an event that has already started',
    };
  }
  if (event.availableSeats < tickets) {
    return {
      ok: false,
      statusCode: 409,
      message: 'Not enough seats available',
    };
  }
  return { ok: true };
}

export function canCancelBooking(booking, event, userId, now = new Date()) {
  if (!booking) {
    return { ok: false, statusCode: 404, message: 'Booking not found' };
  }
  if (booking.user.toString() !== userId) {
    return {
      ok: false,
      statusCode: 403,
      message: 'You are not permitted to cancel this booking',
    };
  }
  if (booking.status !== 'confirmed') {
    return {
      ok: false,
      statusCode: 409,
      message: 'Booking is already cancelled',
    };
  }
  if (!event) {
    return {
      ok: false,
      statusCode: 409,
      message: 'Associated event is no longer available',
    };
  }
  if (new Date(event.startsAt) <= now) {
    return {
      ok: false,
      statusCode: 409,
      message: 'Cannot cancel a booking after the event has started',
    };
  }
  return { ok: true };
}

export const bookingService = {
  async bookTickets(userId, eventId, tickets) {
    return runInTransaction(async (session) => {
      const now = new Date();
      const event = await eventRepository.findById(eventId, session);
      const eligibility = canBookEvent(event, tickets, now);
      if (!eligibility.ok) {
        throw new ApiError(eligibility.statusCode, eligibility.message);
      }

      const updatedEvent = await eventRepository.decrementSeatsIfAvailable(
        eventId,
        tickets,
        now,
        session
      );
      if (!updatedEvent) {
        throw new ApiError(409, 'Not enough seats available');
      }

      const ticketPriceAtBooking = updatedEvent.ticketPrice;
      const totalPrice = calculateBookingTotal(ticketPriceAtBooking, tickets);

      const booking = await bookingRepository.createWithSession(
        {
          user: userId,
          event: eventId,
          tickets,
          ticketPriceAtBooking,
          totalPrice,
          bookedAt: now,
          status: 'confirmed',
          cancelledAt: null,
          eventSnapshot: {
            eventCode: updatedEvent.eventCode,
            name: updatedEvent.name,
            venue: updatedEvent.venue,
            category: updatedEvent.category,
            startsAt: updatedEvent.startsAt,
          },
        },
        session
      );

      return {
        booking,
        availableSeats: updatedEvent.availableSeats,
      };
    });
  },

  async confirmSeatBooking(userId, eventId, seatIds) {
    const uniqueSeatIds = [...new Set(seatIds)];

    try {
      const confirmed = await runInTransaction(async (session) => {
        const now = new Date();
        const event = await eventRepository.findById(eventId, session);
        if (!event) {
          throw new ApiError(404, 'Event not found');
        }
        if (new Date(event.startsAt) <= now) {
          throw new ApiError(
            409,
            'Cannot book tickets for an event that has already started'
          );
        }

        await seatRepository.releaseExpiredHolds(eventId, now, session);

        const maxLimit = event.seatConfig?.maxSeatsPerBooking || 10;
        if (uniqueSeatIds.length > maxLimit) {
          throw new ApiError(
            400,
            `You can book at most ${maxLimit} seats per booking`
          );
        }

        const seats = await seatRepository.findByIdsForEvent(
          eventId,
          uniqueSeatIds,
          session
        );
        if (seats.length !== uniqueSeatIds.length) {
          throw new ApiError(
            404,
            'One or more selected seats do not belong to this event'
          );
        }

        for (const seat of seats) {
          if (seat.showtime.getTime() !== event.startsAt.getTime()) {
            throw new ApiError(409, 'Seat showtime does not match event showtime');
          }
          if (seat.status === 'booked') {
            throw new ApiError(
              409,
              `Seat ${seat.seatNumber} is already booked`
            );
          }
          if (seat.status === 'held' && seat.heldBy?.toString() !== userId) {
            throw new ApiError(
              409,
              `Seat ${seat.seatNumber} is currently held by another user`
            );
          }
          if (seat.status !== 'held' || !seat.holdExpiresAt || seat.holdExpiresAt <= now) {
            throw new ApiError(
              409,
              `Your hold on seat ${seat.seatNumber} has expired. Please reselect seats.`
            );
          }
        }

        const updateResult = await seatRepository.markSeatsBookedFromHold(
          eventId,
          event.startsAt,
          uniqueSeatIds,
          userId,
          now,
          session
        );

        if (updateResult.modifiedCount !== uniqueSeatIds.length) {
          throw new ApiError(
            409,
            'One or more selected seats are no longer available'
          );
        }

        const totalPrice = calculateSeatsTotal(seats);
        const avgPrice =
          Math.round((totalPrice / seats.length) * 100) / 100;

        const seatSnapshots = seats.map((seat) => ({
          seatId: seat._id,
          seatNumber: seat.seatNumber,
          row: seat.row,
          section: seat.section,
          category: seat.category,
          priceAtBooking: seat.price,
        }));

        const booking = await bookingRepository.createWithSession(
          {
            user: userId,
            event: eventId,
            tickets: seats.length,
            ticketPriceAtBooking: avgPrice,
            totalPrice,
            seats: seatSnapshots,
            bookedAt: now,
            status: 'confirmed',
            cancelledAt: null,
            eventSnapshot: {
              eventCode: event.eventCode,
              name: event.name,
              venue: event.venue,
              category: event.category,
              startsAt: event.startsAt,
            },
          },
          session
        );

        await seatRepository.attachBookingToSeats(
          uniqueSeatIds,
          booking._id,
          session
        );
        const summary = await syncEventAvailableSeats(eventId, session);

        return {
          bookingId: booking._id,
          availableSeats: summary.availableCount,
        };
      });

      const populatedBooking = await bookingRepository.findByIdPopulated(
        confirmed.bookingId
      );

      return {
        booking: populatedBooking,
        availableSeats: confirmed.availableSeats,
      };
    } catch (err) {
      // Safely release any active holds owned by this user when confirmation fails.
      try {
        await seatRepository.releaseUserHolds(eventId, userId, uniqueSeatIds);
        await syncEventAvailableSeats(eventId);
      } catch {
        // Ignore cleanup errors so the primary confirmation error surfaces cleanly.
      }
      throw err;
    }
  },

  async getMyBookings(userId, { page = 1, limit = 10 } = {}) {
    return bookingRepository.findByUserPaginated({ userId, page, limit });
  },

  async cancelBooking(userId, bookingId) {
    const result = await runInTransaction(async (session) => {
      const now = new Date();
      const existingBooking = await bookingRepository.findById(
        bookingId,
        session
      );
      if (!existingBooking) {
        throw new ApiError(404, 'Booking not found');
      }

      if (existingBooking.user.toString() !== userId) {
        throw new ApiError(403, 'You are not permitted to cancel this booking');
      }

      const event = await eventRepository.findById(
        existingBooking.event,
        session
      );
      const eligibility = canCancelBooking(existingBooking, event, userId, now);
      if (!eligibility.ok) {
        throw new ApiError(eligibility.statusCode, eligibility.message);
      }

      const cancelledBooking = await bookingRepository.markCancelledIfConfirmed(
        bookingId,
        userId,
        now,
        session
      );
      if (!cancelledBooking) {
        throw new ApiError(409, 'Booking is already cancelled');
      }

      let availableSeats;
      if (existingBooking.seats && existingBooking.seats.length > 0) {
        const seatIds = existingBooking.seats.map((s) => s.seatId);
        await seatRepository.releaseBookedSeatsForBooking(
          bookingId,
          seatIds,
          session
        );
        const summary = await syncEventAvailableSeats(event._id, session);
        availableSeats = summary.availableCount;
      } else {
        const updatedEvent = await eventRepository.incrementSeats(
          event._id,
          cancelledBooking.tickets,
          session
        );
        if (!updatedEvent) {
          throw new ApiError(409, 'Associated event is no longer available');
        }
        availableSeats = updatedEvent.availableSeats;
      }

      return {
        bookingId: cancelledBooking._id,
        availableSeats,
      };
    });

    const populatedBooking = await bookingRepository.findByIdPopulated(
      result.bookingId
    );

    return {
      booking: populatedBooking,
      availableSeats: result.availableSeats,
    };
  },
};

export default bookingService;
