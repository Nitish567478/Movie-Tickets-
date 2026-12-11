import mongoose from 'mongoose';
import ApiError from '../utils/ApiError.js';
import eventRepository from '../repositories/eventRepository.js';
import bookingRepository from '../repositories/bookingRepository.js';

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

async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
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

      const updatedEvent = await eventRepository.incrementSeats(
        event._id,
        cancelledBooking.tickets,
        session
      );
      if (!updatedEvent) {
        throw new ApiError(409, 'Associated event is no longer available');
      }

      return {
        bookingId: cancelledBooking._id,
        availableSeats: updatedEvent.availableSeats,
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
