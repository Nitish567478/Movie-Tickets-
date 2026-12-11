import ApiError from '../utils/ApiError.js';
import runInTransaction from '../utils/transaction.js';
import eventRepository from '../repositories/eventRepository.js';
import seatRepository from '../repositories/seatRepository.js';
import Event from '../models/Event.js';

export function getDefaultSeatConfig(basePrice = 200) {
  const safePrice = Number.isFinite(basePrice) && basePrice >= 0 ? basePrice : 200;
  return {
    rows: 8,
    seatsPerRow: 10,
    sections: { left: 2, middle: 6, right: 2 },
    categoryPrices: {
      front: safePrice,
      middle: safePrice,
      back: safePrice,
      corner: safePrice,
    },
    cornerSectionsEnabled: true,
    maxSeatsPerBooking: 10,
    holdDurationMinutes: 5,
  };
}

export function validateLayoutConfig(seatConfig) {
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
    if (
      typeof categoryPrices?.[cat] !== 'number' ||
      categoryPrices[cat] < 0
    ) {
      throw new ApiError(400, `Invalid price for category ${cat}`);
    }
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

export function buildSeatGrid({ eventId, showtime, seatConfig }) {
  validateLayoutConfig(seatConfig);

  const {
    rows,
    seatsPerRow,
    sections,
    categoryPrices,
    rowCategories,
    cornerSectionsEnabled = true,
  } = seatConfig;

  const seats = [];

  for (let r = 0; r < rows; r += 1) {
    const rowLabel = String.fromCharCode(65 + r);
    const overriddenRowCat =
      rowCategories instanceof Map
        ? rowCategories.get(rowLabel)
        : rowCategories?.[rowLabel];
    const rowCategory = overriddenRowCat || getDefaultRowCategory(r, rows);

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

      const price = categoryPrices[category];

      seats.push({
        event: eventId,
        showtime,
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

export function calculateSeatsTotal(seats) {
  const raw = seats.reduce((sum, seat) => sum + Number(seat.price || 0), 0);
  return Math.round(raw * 100) / 100;
}

export async function syncEventAvailableSeats(eventId, session = null) {
  const summary = await seatRepository.countByStatus(eventId, session);
  await Event.findByIdAndUpdate(
    eventId,
    {
      $set: {
        totalSeats: summary.totalSeats,
        availableSeats: summary.availableCount,
      },
    },
    session ? { session } : {}
  ).exec();
  return summary;
}

export async function ensureSeatsInitialized(event, session = null) {
  const existing = await seatRepository.findByEventId(event._id, session);
  if (existing.length > 0) {
    return existing;
  }

  const effectiveConfig =
    event.seatConfig?.rows && event.seatConfig?.sections
      ? event.seatConfig
      : getDefaultSeatConfig(event.ticketPrice);

  const grid = buildSeatGrid({
    eventId: event._id,
    showtime: event.startsAt,
    seatConfig: effectiveConfig,
  });

  const inserted = await seatRepository.insertMany(grid, session);
  await Event.findByIdAndUpdate(
    event._id,
    {
      $set: {
        seatConfig: effectiveConfig,
        totalSeats: inserted.length,
        availableSeats: inserted.length,
      },
    },
    session ? { session } : {}
  ).exec();

  return inserted;
}

export const seatService = {
  async getEventSeats(eventId) {
    return runInTransaction(async (session) => {
      const event = await eventRepository.findById(eventId, session);
      if (!event) {
        throw new ApiError(404, 'Event not found');
      }

      await ensureSeatsInitialized(event, session);
      await seatRepository.releaseExpiredHolds(eventId, new Date(), session);
      const summary = await syncEventAvailableSeats(eventId, session);
      const seats = await seatRepository.findByEventId(eventId, session);
      const freshEvent = await eventRepository.findById(eventId, session);

      return {
        event: freshEvent,
        seatConfig: freshEvent.seatConfig,
        seats,
        summary,
      };
    });
  },

  async holdSeats(userId, eventId, seatIds) {
    const uniqueSeatIds = [...new Set(seatIds)];

    return runInTransaction(async (session) => {
      const now = new Date();
      const event = await eventRepository.findById(eventId, session);
      if (!event) {
        throw new ApiError(404, 'Event not found');
      }
      if (new Date(event.startsAt) <= now) {
        throw new ApiError(
          409,
          'Cannot hold seats for an event that has already started'
        );
      }

      await ensureSeatsInitialized(event, session);
      await seatRepository.releaseExpiredHolds(eventId, now, session);

      const maxLimit = event.seatConfig?.maxSeatsPerBooking || 10;
      const holdMinutes = event.seatConfig?.holdDurationMinutes || 5;

      const requestedSeats = await seatRepository.findByIdsForEvent(
        eventId,
        uniqueSeatIds,
        session
      );
      if (requestedSeats.length !== uniqueSeatIds.length) {
        throw new ApiError(
          404,
          'One or more selected seats do not belong to this event'
        );
      }

      for (const seat of requestedSeats) {
        if (seat.showtime.getTime() !== event.startsAt.getTime()) {
          throw new ApiError(409, 'Seat showtime mismatch');
        }
        if (seat.status === 'booked') {
          throw new ApiError(
            409,
            `Seat ${seat.seatNumber} is already booked`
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

      const existingUserHolds = await seatRepository.countHeldByUserForEvent(
        eventId,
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
          `You can select at most ${maxLimit} seats per booking`
        );
      }

      const holdExpiresAt = new Date(now.getTime() + holdMinutes * 60 * 1000);
      const updateResult = await seatRepository.holdSeatsConditionally(
        eventId,
        event.startsAt,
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

      const summary = await syncEventAvailableSeats(eventId, session);
      const heldSeats = await seatRepository.findByIdsForEvent(
        eventId,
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

  async releaseHolds(userId, eventId, seatIds = []) {
    return runInTransaction(async (session) => {
      const event = await eventRepository.findById(eventId, session);
      if (!event) {
        throw new ApiError(404, 'Event not found');
      }

      await seatRepository.releaseUserHolds(eventId, userId, seatIds, session);
      const summary = await syncEventAvailableSeats(eventId, session);

      return { summary };
    });
  },

  async updateSeatLayout(eventId, layoutConfig) {
    validateLayoutConfig(layoutConfig);

    return runInTransaction(async (session) => {
      const event = await eventRepository.findById(eventId, session);
      if (!event) {
        throw new ApiError(404, 'Event not found');
      }

      await seatRepository.releaseExpiredHolds(eventId, new Date(), session);
      const hasOccupied = await seatRepository.hasActiveOrBookedSeats(
        eventId,
        session
      );
      if (hasOccupied) {
        throw new ApiError(
          409,
          'Cannot modify seat layout structure while seats are booked or held'
        );
      }

      await seatRepository.deleteByEventId(eventId, session);
      const newGrid = buildSeatGrid({
        eventId: event._id,
        showtime: event.startsAt,
        seatConfig: layoutConfig,
      });
      const inserted = await seatRepository.insertMany(newGrid, session);

      const minPrice = Math.min(...Object.values(layoutConfig.categoryPrices));
      const updatedEvent = await Event.findByIdAndUpdate(
        eventId,
        {
          $set: {
            seatConfig: layoutConfig,
            totalSeats: inserted.length,
            availableSeats: inserted.length,
            ticketPrice: minPrice,
          },
        },
        { new: true, session }
      ).exec();

      const summary = await seatRepository.countByStatus(eventId, session);

      return {
        event: updatedEvent,
        seats: inserted,
        summary,
      };
    });
  },

  async updateSeatPricing(eventId, categoryPrices) {
    return runInTransaction(async (session) => {
      const event = await eventRepository.findById(eventId, session);
      if (!event) {
        throw new ApiError(404, 'Event not found');
      }

      await ensureSeatsInitialized(event, session);
      await seatRepository.updateAvailableSeatPricesByCategory(
        eventId,
        categoryPrices,
        session
      );

      const minPrice = Math.min(...Object.values(categoryPrices));
      const updatedEvent = await Event.findByIdAndUpdate(
        eventId,
        {
          $set: {
            'seatConfig.categoryPrices': categoryPrices,
            ticketPrice: minPrice,
          },
        },
        { new: true, session }
      ).exec();

      const seats = await seatRepository.findByEventId(eventId, session);
      const summary = await seatRepository.countByStatus(eventId, session);

      return {
        event: updatedEvent,
        seats,
        summary,
      };
    });
  },
};

export default seatService;
