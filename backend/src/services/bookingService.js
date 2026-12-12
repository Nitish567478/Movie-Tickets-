import ApiError from '../utils/ApiError.js';
import runInTransaction from '../utils/transaction.js';
import eventRepository from '../repositories/eventRepository.js';
import bookingRepository from '../repositories/bookingRepository.js';
import seatRepository from '../repositories/seatRepository.js';
import {
  calculateSeatTotals,
  syncShowtimeAndEventCounts,
} from './seatService.js';

export function calculateBookingTotal(ticketPrice, tickets) {
  return Math.round(ticketPrice * tickets * 100) / 100;
}

export function canBookEvent(event, tickets, now = new Date()) {
  if (!event) {
    return { ok: false, statusCode: 404, message: 'Event not found' };
  }
  if (event.status === 'draft') {
    return {
      ok: false,
      statusCode: 409,
      message: 'This event is not available for booking',
    };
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
          subtotal: totalPrice,
          charges: 0,
          totalPrice,
          bookedAt: now,
          status: 'confirmed',
          cancelledAt: null,
          eventSnapshot: {
            eventCode: updatedEvent.eventCode,
            name: updatedEvent.name,
            venue: updatedEvent.venue,
            theatreLocation: updatedEvent.theatreLocation || '',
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

  async confirmSeatBooking(
    userId,
    { showtimeId, seatIds, requestedQuantity }
  ) {
    const uniqueSeatIds = [...new Set(seatIds)];

    if (
      requestedQuantity !== undefined &&
      uniqueSeatIds.length !== requestedQuantity
    ) {
      throw new ApiError(
        400,
        `Please select exactly ${requestedQuantity} seat(s) to confirm booking`
      );
    }

    try {
      const confirmed = await runInTransaction(async (session) => {
        const now = new Date();
        const showtime = await seatRepository.findShowtimeById(
          showtimeId,
          session
        );
        if (!showtime) {
          throw new ApiError(404, 'Showtime not found');
        }

        const event = await eventRepository.findById(showtime.event, session);
        if (!event) {
          throw new ApiError(404, 'Event not found');
        }
        if (event.status === 'draft') {
          throw new ApiError(409, 'This event is not available for booking');
        }

        if (new Date(showtime.startsAt) <= now) {
          throw new ApiError(
            409,
            'Cannot book tickets for a showtime that has already started'
          );
        }

        await seatRepository.releaseExpiredHolds(showtimeId, now, session);

        const maxLimit = showtime.seatConfig?.maxSeatsPerBooking || 10;
        if (uniqueSeatIds.length > maxLimit) {
          throw new ApiError(
            400,
            `You can book at most ${maxLimit} seats per booking`
          );
        }

        const seats = await seatRepository.findSeatsByIdsForShowtime(
          showtimeId,
          uniqueSeatIds,
          session
        );
        if (seats.length !== uniqueSeatIds.length) {
          throw new ApiError(
            404,
            'One or more selected seats do not belong to this showtime'
          );
        }

        for (const seat of seats) {
          if (seat.status === 'booked') {
            throw new ApiError(
              409,
              `Seat ${seat.seatNumber} is already booked`
            );
          }
          if (seat.status === 'blocked') {
            throw new ApiError(
              409,
              `Seat ${seat.seatNumber} is blocked by administrator`
            );
          }
          if (seat.status === 'held' && seat.heldBy?.toString() !== userId) {
            throw new ApiError(
              409,
              `Seat ${seat.seatNumber} is currently held by another user`
            );
          }
          if (
            seat.status !== 'held' ||
            !seat.holdExpiresAt ||
            seat.holdExpiresAt <= now
          ) {
            throw new ApiError(
              409,
              `Your hold on seat ${seat.seatNumber} has expired. Please reselect seats.`
            );
          }
        }

        const updateResult = await seatRepository.markSeatsBookedFromHold(
          showtimeId,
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

        const { subtotal, charges, totalPrice } = calculateSeatTotals(
          seats,
          event.convenienceFee || 0
        );
        const avgPrice =
          Math.round((subtotal / seats.length) * 100) / 100;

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
            event: event._id,
            showtime: showtime._id,
            tickets: seats.length,
            ticketPriceAtBooking: avgPrice,
            subtotal,
            charges,
            totalPrice,
            seats: seatSnapshots,
            bookedAt: now,
            status: 'confirmed',
            cancelledAt: null,
            eventSnapshot: {
              eventCode: event.eventCode,
              name: event.name,
              venue: showtime.theatreName || event.venue,
              theatreLocation:
                showtime.theatreLocation || event.theatreLocation || '',
              category: event.category,
              startsAt: showtime.startsAt,
            },
          },
          session
        );

        await seatRepository.attachBookingToSeats(
          uniqueSeatIds,
          booking._id,
          session
        );
        const summary = await syncShowtimeAndEventCounts(showtimeId, session);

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
      // Release any active holds owned by this user on failed confirmation.
      try {
        await seatRepository.releaseUserHolds(showtimeId, userId, uniqueSeatIds);
        await syncShowtimeAndEventCounts(showtimeId);
      } catch {
        // Ignore cleanup errors so primary failure is reported.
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
      if (existingBooking.seats && existingBooking.seats.length > 0 && existingBooking.showtime) {
        const seatIds = existingBooking.seats.map((s) => s.seatId);
        await seatRepository.releaseBookedSeatsForBooking(
          bookingId,
          seatIds,
          session
        );
        const summary = await syncShowtimeAndEventCounts(
          existingBooking.showtime,
          session
        );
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
