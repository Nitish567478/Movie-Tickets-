import ApiError from '../utils/ApiError.js';
import runInTransaction from '../utils/transaction.js';
import eventRepository from '../repositories/eventRepository.js';
import seatRepository from '../repositories/seatRepository.js';
import Event from '../models/Event.js';
import Showtime from '../models/Showtime.js';
import Seat from '../models/Seat.js';

export function getDefaultSeatConfig(basePrice = 150) {
  const safeBase = Number.isFinite(basePrice) && basePrice >= 0 ? basePrice : 150;
  return {
    rows: 8,
    seatsPerRow: 10,
    sections: { left: 2, middle: 6, right: 2 },
    premiumRows: ['H'],
    cornerSectionsEnabled: true,
    categoryPrices: {
      front: safeBase,
      middle: safeBase + 100,
      back: safeBase + 50,
      corner: safeBase + 30,
      premium: safeBase + 200,
    },
    maxSeatsPerBooking: 10,
    holdDurationMinutes: 5,
  };
}

export function validateSeatConfig(seatConfig) {
  const { rows, seatsPerRow, sections, categoryPrices } = seatConfig;
  if (!rows || rows < 1 || rows > 20) {
    throw new ApiError(400, 'rows must be between 1 and 20');
  }
  if (!seatsPerRow || seatsPerRow < 3 || seatsPerRow > 26) {
    throw new ApiError(400, 'seatsPerRow must be between 3 and 26');
  }
  const sectionSum =
    (sections?.left || 0) + (sections?.middle || 0) + (sections?.right || 0);
  if (sectionSum !== seatsPerRow) {
    throw new ApiError(
      400,
      'Section seat counts (left + middle + right) must sum to seatsPerRow'
    );
  }

  for (const cat of ['front', 'middle', 'back', 'corner']) {
    if (typeof categoryPrices?.[cat] !== 'number' || categoryPrices[cat] < 0) {
      throw new ApiError(400, `Invalid price for category ${cat}`);
    }
  }
  if (
    categoryPrices?.premium !== undefined &&
    (typeof categoryPrices.premium !== 'number' || categoryPrices.premium < 0)
  ) {
    throw new ApiError(400, 'Invalid price for category premium');
  }
}

export function getDefaultRowCategory(rowIndex, totalRows) {
  const frontRows = Math.max(1, Math.floor(totalRows / 3));
  const backStart = Math.max(
    frontRows + 1,
    totalRows - Math.max(1, Math.floor(totalRows / 3))
  );

  if (rowIndex < frontRows) return 'front';
  if (rowIndex < backStart) return 'middle';
  return 'back';
}

export function buildShowtimeSeatGrid({ eventId, showtimeId, seatConfig }) {
  validateSeatConfig(seatConfig);

  const {
    rows,
    seatsPerRow,
    sections,
    categoryPrices,
    premiumRows = [],
    cornerSectionsEnabled = true,
  } = seatConfig;

  const premiumSet = new Set(premiumRows.map((r) => r.toUpperCase()));
  const effectivePrices = {
    ...categoryPrices,
    premium:
      categoryPrices.premium !== undefined
        ? categoryPrices.premium
        : categoryPrices.middle,
  };

  const seats = [];

  for (let r = 0; r < rows; r += 1) {
    const rowLabel = String.fromCharCode(65 + r);
    const rowCategory = premiumSet.has(rowLabel)
      ? 'premium'
      : getDefaultRowCategory(r, rows);

    for (let col = 1; col <= seatsPerRow; col += 1) {
      let section = 'right';
      if (col <= sections.left) {
        section = 'left';
      } else if (col <= sections.left + sections.middle) {
        section = 'middle';
      }

      const category =
        cornerSectionsEnabled && (section === 'left' || section === 'right')
          ? 'corner'
          : rowCategory;

      const price = effectivePrices[category];

      seats.push({
        event: eventId,
        showtime: showtimeId,
        seatNumber: `${rowLabel}${col}`,
        row: rowLabel,
        column: col,
        section,
        category,
        price,
        status: 'available',
        heldBy: null,
        holdExpiresAt: null,
        booking: null,
      });
    }
  }

  return seats;
}

export function calculateSeatTotals(seats, convenienceFee = 0) {
  const subtotal =
    Math.round(
      seats.reduce((sum, seat) => sum + Number(seat.price || 0), 0) * 100
    ) / 100;
  const charges = Math.round(Number(convenienceFee || 0) * 100) / 100;
  const totalPrice = Math.round((subtotal + charges) * 100) / 100;

  return { subtotal, charges, totalPrice };
}

export async function syncShowtimeAndEventCounts(showtimeId, session = null) {
  const summary = await seatRepository.countByStatusForShowtime(
    showtimeId,
    session
  );
  const showtime = await Showtime.findByIdAndUpdate(
    showtimeId,
    {
      $set: {
        totalSeats: summary.totalSeats,
        availableSeats: summary.availableCount,
      },
    },
    { new: true, ...(session ? { session } : {}) }
  ).exec();

  if (showtime) {
    const allShowtimes = await Showtime.find(
      { event: showtime.event },
      'totalSeats availableSeats',
      session ? { session } : {}
    )
      .lean()
      .exec();

    const totalEventSeats = allShowtimes.reduce(
      (sum, st) => sum + (st.totalSeats || 0),
      0
    );
    const availableEventSeats = allShowtimes.reduce(
      (sum, st) => sum + (st.availableSeats || 0),
      0
    );

    await Event.findByIdAndUpdate(
      showtime.event,
      {
        $set: {
          totalSeats: totalEventSeats,
          availableSeats: availableEventSeats,
        },
      },
      session ? { session } : {}
    ).exec();
  }

  return summary;
}

export async function ensureDefaultShowtimeForEvent(
  event,
  customConfig = null,
  session = null
) {
  const existingShowtimes = await seatRepository.findShowtimesByEvent(
    event._id,
    session
  );
  if (existingShowtimes.length > 0) {
    return existingShowtimes;
  }

  const config = customConfig || getDefaultSeatConfig(event.ticketPrice);
  const totalConfigured = config.rows * config.seatsPerRow;

  const showtime = await seatRepository.createShowtime(
    {
      event: event._id,
      theatreName: event.venue,
      theatreLocation: event.theatreLocation || '',
      startsAt: event.startsAt,
      seatConfig: config,
      totalSeats: totalConfigured,
      availableSeats: totalConfigured,
    },
    session
  );

  const grid = buildShowtimeSeatGrid({
    eventId: event._id,
    showtimeId: showtime._id,
    seatConfig: config,
  });
  await seatRepository.insertManySeats(grid, session);
  await syncShowtimeAndEventCounts(showtime._id, session);

  const refreshed = await seatRepository.findShowtimesByEvent(
    event._id,
    session
  );
  return refreshed;
}

export const seatService = {
  async getShowtimesForEvent(eventId) {
    return runInTransaction(async (session) => {
      const event = await eventRepository.findById(eventId, session);
      if (!event || event.status === 'draft') {
        throw new ApiError(404, 'Event not found');
      }

      const showtimes = await ensureDefaultShowtimeForEvent(
        event,
        null,
        session
      );
      for (const st of showtimes) {
        await seatRepository.releaseExpiredHolds(st._id, new Date(), session);
        await syncShowtimeAndEventCounts(st._id, session);
      }

      const freshShowtimes = await seatRepository.findShowtimesByEvent(
        eventId,
        session
      );
      const freshEvent = await eventRepository.findById(eventId, session);

      return {
        event: freshEvent,
        showtimes: freshShowtimes,
      };
    });
  },

  async getShowtimeSeats(showtimeId) {
    return runInTransaction(async (session) => {
      const showtime = await seatRepository.findShowtimeById(
        showtimeId,
        session
      );
      if (!showtime) {
        throw new ApiError(404, 'Showtime not found');
      }

      const event = await eventRepository.findById(showtime.event, session);
      if (!event || event.status === 'draft') {
        throw new ApiError(404, 'Showtime not found');
      }

      await seatRepository.releaseExpiredHolds(
        showtimeId,
        new Date(),
        session
      );
      const summary = await syncShowtimeAndEventCounts(showtimeId, session);
      const seats = await seatRepository.findSeatsByShowtime(
        showtimeId,
        session
      );
      const freshShowtime = await seatRepository.findShowtimeById(
        showtimeId,
        session
      );
      return {
        event,
        showtime: freshShowtime,
        seats,
        summary,
      };
    });
  },

  async holdSeats(userId, showtimeId, seatIds) {
    const uniqueSeatIds = [...new Set(seatIds)];

    return runInTransaction(async (session) => {
      const now = new Date();
      const showtime = await seatRepository.findShowtimeById(
        showtimeId,
        session
      );
      if (!showtime) {
        throw new ApiError(404, 'Showtime not found');
      }
      const event = await eventRepository.findById(showtime.event, session);
      if (!event || event.status === 'draft') {
        throw new ApiError(404, 'Showtime not found');
      }
      if (new Date(showtime.startsAt) <= now) {
        throw new ApiError(
          409,
          'Cannot hold seats for a showtime that has already started'
        );
      }

      await seatRepository.releaseExpiredHolds(showtimeId, now, session);

      const maxLimit = showtime.seatConfig?.maxSeatsPerBooking || 10;
      const holdMinutes = showtime.seatConfig?.holdDurationMinutes || 5;

      const requestedSeats = await seatRepository.findSeatsByIdsForShowtime(
        showtimeId,
        uniqueSeatIds,
        session
      );
      if (requestedSeats.length !== uniqueSeatIds.length) {
        throw new ApiError(
          404,
          'One or more selected seats do not belong to this showtime'
        );
      }

      for (const seat of requestedSeats) {
        if (seat.status === 'booked') {
          throw new ApiError(409, `Seat ${seat.seatNumber} is already booked`);
        }
        if (seat.status === 'blocked') {
          throw new ApiError(
            409,
            `Seat ${seat.seatNumber} is blocked by administrator`
          );
        }
        if (
          seat.status === 'held' &&
          seat.heldBy?.toString() !== userId &&
          seat.holdExpiresAt > now
        ) {
          throw new ApiError(
            409,
            `Seat ${seat.seatNumber} is temporarily held by another user`
          );
        }
      }

      const existingUserHolds = await seatRepository.countHeldByUserForShowtime(
        showtimeId,
        userId,
        now,
        session
      );
      const alreadyHeldRequestedCount = requestedSeats.filter(
        (s) => s.status === 'held' && s.heldBy?.toString() === userId
      ).length;
      const totalAfterHold =
        existingUserHolds + (requestedSeats.length - alreadyHeldRequestedCount);

      if (totalAfterHold > maxLimit) {
        throw new ApiError(
          400,
          `You can hold at most ${maxLimit} seats per booking`
        );
      }

      const holdExpiresAt = new Date(now.getTime() + holdMinutes * 60 * 1000);
      const updateResult = await seatRepository.holdSeatsConditionally(
        showtimeId,
        uniqueSeatIds,
        userId,
        now,
        holdExpiresAt,
        session
      );

      if (updateResult.matchedCount !== uniqueSeatIds.length) {
        throw new ApiError(
          409,
          'One or more selected seats are no longer available'
        );
      }

      const summary = await syncShowtimeAndEventCounts(showtimeId, session);
      const heldSeats = await seatRepository.findSeatsByIdsForShowtime(
        showtimeId,
        uniqueSeatIds,
        session
      );

      return {
        heldSeats,
        holdExpiresAt,
        summary,
      };
    });
  },

  async releaseHolds(userId, showtimeId, seatIds = []) {
    return runInTransaction(async (session) => {
      const showtime = await seatRepository.findShowtimeById(
        showtimeId,
        session
      );
      if (!showtime) {
        throw new ApiError(404, 'Showtime not found');
      }

      await seatRepository.releaseUserHolds(showtimeId, userId, seatIds, session);
      const summary = await syncShowtimeAndEventCounts(showtimeId, session);

      return { summary };
    });
  },

  async updateShowtimeLayout(adminId, showtimeId, layoutConfig) {
    validateSeatConfig(layoutConfig);

    return runInTransaction(async (session) => {
      const showtime = await seatRepository.findShowtimeById(
        showtimeId,
        session
      );
      if (!showtime) {
        throw new ApiError(404, 'Showtime not found');
      }

      await seatRepository.releaseExpiredHolds(
        showtimeId,
        new Date(),
        session
      );
      const hasOccupied = await seatRepository.hasActiveOrBookedSeats(
        showtimeId,
        session
      );
      if (hasOccupied) {
        throw new ApiError(
          409,
          'Cannot modify theatre seating layout while seats are booked or held'
        );
      }

      const normalizedConfig = {
        ...layoutConfig,
        categoryPrices: {
          ...layoutConfig.categoryPrices,
          premium:
            layoutConfig.categoryPrices.premium !== undefined
              ? layoutConfig.categoryPrices.premium
              : layoutConfig.categoryPrices.middle,
        },
      };

      await seatRepository.deleteSeatsByShowtime(showtimeId, session);
      const grid = buildShowtimeSeatGrid({
        eventId: showtime.event,
        showtimeId: showtime._id,
        seatConfig: normalizedConfig,
      });
      const inserted = await seatRepository.insertManySeats(grid, session);

      const minPrice = Math.min(
        ...Object.values(normalizedConfig.categoryPrices)
      );
      await Showtime.findByIdAndUpdate(
        showtimeId,
        {
          $set: {
            seatConfig: normalizedConfig,
            totalSeats: inserted.length,
            availableSeats: inserted.length,
          },
        },
        { session }
      ).exec();

      await Event.findByIdAndUpdate(
        showtime.event,
        { $set: { ticketPrice: minPrice } },
        { session }
      ).exec();

      const summary = await syncShowtimeAndEventCounts(showtimeId, session);

      await seatRepository.recordAuditLog(
        {
          actor: adminId,
          action: 'LAYOUT_UPDATED',
          targetType: 'Showtime',
          targetId: showtimeId,
          details: {
            rows: normalizedConfig.rows,
            seatsPerRow: normalizedConfig.seatsPerRow,
            sections: normalizedConfig.sections,
          },
        },
        session
      );

      const freshShowtime = await seatRepository.findShowtimeById(
        showtimeId,
        session
      );
      return {
        showtime: freshShowtime,
        seats: inserted,
        summary,
      };
    });
  },

  async updateShowtimePricing(adminId, showtimeId, categoryPrices) {
    return runInTransaction(async (session) => {
      const showtime = await seatRepository.findShowtimeById(
        showtimeId,
        session
      );
      if (!showtime) {
        throw new ApiError(404, 'Showtime not found');
      }

      const normalizedPrices = {
        ...categoryPrices,
        premium:
          categoryPrices.premium !== undefined
            ? categoryPrices.premium
            : showtime.seatConfig?.categoryPrices?.premium ??
              categoryPrices.middle,
      };

      await seatRepository.updateAvailableSeatPricesByCategory(
        showtimeId,
        normalizedPrices,
        session
      );

      const minPrice = Math.min(...Object.values(normalizedPrices));
      await Showtime.findByIdAndUpdate(
        showtimeId,
        { $set: { 'seatConfig.categoryPrices': normalizedPrices } },
        { session }
      ).exec();
      await Event.findByIdAndUpdate(
        showtime.event,
        { $set: { ticketPrice: minPrice } },
        { session }
      ).exec();

      await seatRepository.recordAuditLog(
        {
          actor: adminId,
          action: 'PRICING_UPDATED',
          targetType: 'Showtime',
          targetId: showtimeId,
          details: { categoryPrices: normalizedPrices },
        },
        session
      );

      const freshShowtime = await seatRepository.findShowtimeById(
        showtimeId,
        session
      );
      const seats = await seatRepository.findSeatsByShowtime(
        showtimeId,
        session
      );
      const summary = await syncShowtimeAndEventCounts(showtimeId, session);

      return {
        showtime: freshShowtime,
        seats,
        summary,
      };
    });
  },

  async blockSeat(adminId, seatId) {
    return runInTransaction(async (session) => {
      const seat = await seatRepository.findSeatById(seatId, session);
      if (!seat) {
        throw new ApiError(404, 'Seat not found');
      }

      await seatRepository.releaseExpiredHolds(
        seat.showtime,
        new Date(),
        session
      );
      const freshSeat = await seatRepository.findSeatById(seatId, session);
      if (freshSeat.status === 'booked') {
        throw new ApiError(409, 'Cannot block a seat that is already booked');
      }
      if (freshSeat.status === 'held') {
        throw new ApiError(
          409,
          'Cannot block a seat that is currently held by a customer'
        );
      }
      if (freshSeat.status === 'blocked') {
        throw new ApiError(409, 'Seat is already blocked');
      }

      const updated = await Seat.findOneAndUpdate(
        { _id: seatId, status: 'available' },
        { $set: { status: 'blocked', heldBy: null, holdExpiresAt: null } },
        { new: true, session }
      ).exec();

      if (!updated) {
        throw new ApiError(409, 'Seat could not be blocked');
      }

      const summary = await syncShowtimeAndEventCounts(seat.showtime, session);
      await seatRepository.recordAuditLog(
        {
          actor: adminId,
          action: 'SEAT_BLOCKED',
          targetType: 'Seat',
          targetId: seatId,
          details: {
            seatNumber: updated.seatNumber,
            showtimeId: seat.showtime.toString(),
          },
        },
        session
      );

      return { seat: updated, summary };
    });
  },

  async unblockSeat(adminId, seatId) {
    return runInTransaction(async (session) => {
      const seat = await seatRepository.findSeatById(seatId, session);
      if (!seat) {
        throw new ApiError(404, 'Seat not found');
      }
      if (seat.status !== 'blocked') {
        throw new ApiError(409, 'Only blocked seats can be unblocked');
      }

      const updated = await Seat.findOneAndUpdate(
        { _id: seatId, status: 'blocked' },
        { $set: { status: 'available' } },
        { new: true, session }
      ).exec();

      if (!updated) {
        throw new ApiError(409, 'Seat could not be unblocked');
      }

      const summary = await syncShowtimeAndEventCounts(seat.showtime, session);
      await seatRepository.recordAuditLog(
        {
          actor: adminId,
          action: 'SEAT_UNBLOCKED',
          targetType: 'Seat',
          targetId: seatId,
          details: {
            seatNumber: updated.seatNumber,
            showtimeId: seat.showtime.toString(),
          },
        },
        session
      );

      return { seat: updated, summary };
    });
  },
};

export default seatService;
