import Seat from '../models/Seat.js';
import Showtime from '../models/Showtime.js';
import AuditLog from '../models/AuditLog.js';

export const seatRepository = {
  async findShowtimesByEvent(eventId, session = null) {
    const query = Showtime.find({ event: eventId }).sort({ startsAt: 1 });
    if (session) query.session(session);
    return query.exec();
  },

  async findShowtimeById(showtimeId, session = null) {
    const query = Showtime.findById(showtimeId);
    if (session) query.session(session);
    return query.exec();
  },

  async createShowtime(data, session = null) {
    if (session) {
      const [created] = await Showtime.create([data], { session });
      return created;
    }
    return Showtime.create(data);
  },

  async findSeatById(seatId, session = null) {
    const query = Seat.findById(seatId);
    if (session) query.session(session);
    return query.exec();
  },

  async findSeatsByShowtime(showtimeId, session = null) {
    const query = Seat.find({ showtime: showtimeId }).sort({ row: 1, column: 1 });
    if (session) query.session(session);
    return query.exec();
  },

  async findSeatsByIdsForShowtime(showtimeId, seatIds, session = null) {
    const query = Seat.find({
      _id: { $in: seatIds },
      showtime: showtimeId,
    });
    if (session) query.session(session);
    return query.exec();
  },

  async countHeldByUserForShowtime(showtimeId, userId, now, session = null) {
    const query = Seat.countDocuments({
      showtime: showtimeId,
      status: 'held',
      heldBy: userId,
      holdExpiresAt: { $gt: now },
    });
    if (session) query.session(session);
    return query.exec();
  },

  async insertManySeats(seats, session = null) {
    return Seat.insertMany(seats, session ? { session } : {});
  },

  async deleteSeatsByShowtime(showtimeId, session = null) {
    return Seat.deleteMany(
      { showtime: showtimeId },
      session ? { session } : {}
    ).exec();
  },

  async releaseExpiredHolds(showtimeId, now, session = null) {
    const filter = {
      status: 'held',
      holdExpiresAt: { $lte: now },
    };
    if (showtimeId) {
      filter.showtime = showtimeId;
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

  async hasActiveOrBookedSeats(showtimeId, session = null) {
    const query = Seat.exists({
      showtime: showtimeId,
      status: { $in: ['booked', 'held'] },
    });
    if (session) query.session(session);
    return Boolean(await query.exec());
  },

  async countByStatusForShowtime(showtimeId, session = null) {
    const seats = await Seat.find(
      { showtime: showtimeId },
      'status',
      session ? { session } : {}
    )
      .lean()
      .exec();

    let availableCount = 0;
    let heldCount = 0;
    let bookedCount = 0;
    let blockedCount = 0;

    for (const s of seats) {
      if (s.status === 'available') availableCount += 1;
      else if (s.status === 'held') heldCount += 1;
      else if (s.status === 'booked') bookedCount += 1;
      else if (s.status === 'blocked') blockedCount += 1;
    }

    return {
      totalSeats: seats.length,
      availableCount,
      heldCount,
      bookedCount,
      blockedCount,
    };
  },

  async holdSeatsConditionally(
    showtimeId,
    seatIds,
    userId,
    now,
    holdExpiresAt,
    session
  ) {
    return Seat.updateMany(
      {
        _id: { $in: seatIds },
        showtime: showtimeId,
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

  async releaseUserHolds(showtimeId, userId, seatIds = null, session = null) {
    const filter = {
      showtime: showtimeId,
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

  async markSeatsBookedFromHold(showtimeId, seatIds, userId, now, session) {
    return Seat.updateMany(
      {
        _id: { $in: seatIds },
        showtime: showtimeId,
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

  async updateAvailableSeatPricesByCategory(
    showtimeId,
    categoryPrices,
    session
  ) {
    const ops = Object.entries(categoryPrices).map(([category, price]) => ({
      updateMany: {
        filter: { showtime: showtimeId, category, status: 'available' },
        update: { $set: { price } },
      },
    }));

    if (ops.length > 0) {
      await Seat.bulkWrite(ops, { session });
    }
  },

  async recordAuditLog(
    { actor, action, targetType, targetId, details = {} },
    session = null
  ) {
    if (session) {
      const [log] = await AuditLog.create(
        [{ actor, action, targetType, targetId: String(targetId), details }],
        { session }
      );
      return log;
    }
    return AuditLog.create({
      actor,
      action,
      targetType,
      targetId: String(targetId),
      details,
    });
  },
};

export default seatRepository;
