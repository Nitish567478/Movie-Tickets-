import Seat from '../models/Seat.js';

export const seatRepository = {
  async findByEventId(eventId, session = null) {
    const query = Seat.find({ event: eventId }).sort({ row: 1, column: 1 });
    if (session) query.session(session);
    return query.exec();
  },

  async findByIdsForEvent(eventId, seatIds, session = null) {
    const query = Seat.find({
      _id: { $in: seatIds },
      event: eventId,
    });
    if (session) query.session(session);
    return query.exec();
  },

  async countHeldByUserForEvent(eventId, userId, now, session = null) {
    const query = Seat.countDocuments({
      event: eventId,
      status: 'held',
      heldBy: userId,
      holdExpiresAt: { $gt: now },
    });
    if (session) query.session(session);
    return query.exec();
  },

  async insertMany(seats, session = null) {
    return Seat.insertMany(seats, session ? { session } : {});
  },

  async deleteByEventId(eventId, session = null) {
    return Seat.deleteMany({ event: eventId }, session ? { session } : {}).exec();
  },

  async releaseExpiredHolds(eventId, now, session = null) {
    return Seat.updateMany(
      {
        event: eventId,
        status: 'held',
        holdExpiresAt: { $lte: now },
      },
      {
        $set: {
          status: 'available',
          heldBy: null,
          holdExpiresAt: null,
        },
      },
      session ? { session } : {}
    ).exec();
  },

  async hasActiveOrBookedSeats(eventId, session = null) {
    const query = Seat.exists({
      event: eventId,
      status: { $in: ['booked', 'held'] },
    });
    if (session) query.session(session);
    const result = await query.exec();
    return Boolean(result);
  },

  async countByStatus(eventId, session = null) {
    const seats = await Seat.find({ event: eventId }, 'status', session ? { session } : {}).lean().exec();
    let availableCount = 0;
    let heldCount = 0;
    let bookedCount = 0;

    for (const s of seats) {
      if (s.status === 'available') availableCount += 1;
      else if (s.status === 'held') heldCount += 1;
      else if (s.status === 'booked') bookedCount += 1;
    }

    return {
      totalSeats: seats.length,
      availableCount,
      heldCount,
      bookedCount,
    };
  },

  async holdSeatsConditionally(
    eventId,
    showtime,
    seatIds,
    userId,
    now,
    holdExpiresAt,
    session
  ) {
    return Seat.updateMany(
      {
        _id: { $in: seatIds },
        event: eventId,
        showtime,
        $or: [
          { status: 'available' },
          { status: 'held', heldBy: userId },
          { status: 'held', holdExpiresAt: { $lte: now } },
        ],
      },
      {
        $set: {
          status: 'held',
          heldBy: userId,
          holdExpiresAt,
        },
      },
      { session }
    ).exec();
  },

  async releaseUserHolds(eventId, userId, seatIds = null, session = null) {
    const filter = {
      event: eventId,
      status: 'held',
      heldBy: userId,
    };
    if (seatIds && seatIds.length > 0) {
      filter._id = { $in: seatIds };
    }

    return Seat.updateMany(
      filter,
      {
        $set: {
          status: 'available',
          heldBy: null,
          holdExpiresAt: null,
        },
      },
      session ? { session } : {}
    ).exec();
  },

  async markSeatsBookedFromHold(
    eventId,
    showtime,
    seatIds,
    userId,
    now,
    session
  ) {
    return Seat.updateMany(
      {
        _id: { $in: seatIds },
        event: eventId,
        showtime,
        status: 'held',
        heldBy: userId,
        holdExpiresAt: { $gt: now },
      },
      {
        $set: {
          status: 'booked',
          heldBy: null,
          holdExpiresAt: null,
        },
      },
      { session }
    ).exec();
  },

  async attachBookingToSeats(seatIds, bookingId, session) {
    return Seat.updateMany(
      { _id: { $in: seatIds } },
      { $set: { booking: bookingId } },
      { session }
    ).exec();
  },

  async releaseBookedSeatsForBooking(bookingId, seatIds, session) {
    return Seat.updateMany(
      {
        _id: { $in: seatIds },
        booking: bookingId,
        status: 'booked',
      },
      {
        $set: {
          status: 'available',
          booking: null,
          heldBy: null,
          holdExpiresAt: null,
        },
      },
      { session }
    ).exec();
  },

  async updateAvailableSeatPricesByCategory(eventId, categoryPrices, session) {
    const ops = Object.entries(categoryPrices).map(([category, price]) => ({
      updateMany: {
        filter: { event: eventId, category, status: 'available' },
        update: { $set: { price } },
      },
    }));

    if (ops.length > 0) {
      await Seat.bulkWrite(ops, { session });
    }
  },
};

export default seatRepository;
