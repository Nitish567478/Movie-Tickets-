import mongoose from 'mongoose';
import ApiError from '../utils/ApiError.js';
import eventRepository from '../repositories/eventRepository.js';
import seatRepository from '../repositories/seatRepository.js';
import { buildSeatGrid } from './seatService.js';
import { escapeRegex } from '../validators/eventSchemas.js';

const defaultBookingChecker = {
  async hasConfirmedBookingsForEvent(eventId) {
    const BookingModel = mongoose.models.Booking;
    if (!BookingModel) {
      return false;
    }
    const existing = await BookingModel.exists({
      event: eventId,
      status: 'confirmed',
    });
    return Boolean(existing);
  },
};

export const eventService = {
  async createEvent(data, repo = eventRepository) {
    const existing = await repo.findByEventCode(data.eventCode);
    if (existing) {
      throw new ApiError(409, 'Event code already exists');
    }

    if (!data.seatConfig) {
      return repo.create(data);
    }

    const totalConfigured =
      data.seatConfig.rows * data.seatConfig.seatsPerRow;
    const minPrice = Math.min(
      ...Object.values(data.seatConfig.categoryPrices)
    );
    const createdEvent = await repo.create({
      ...data,
      totalSeats: totalConfigured,
      availableSeats: totalConfigured,
      ticketPrice:
        typeof data.ticketPrice === 'number' ? data.ticketPrice : minPrice,
    });

    const grid = buildSeatGrid({
      eventId: createdEvent._id,
      showtime: createdEvent.startsAt,
      seatConfig: data.seatConfig,
    });
    await seatRepository.insertMany(grid);

    return createdEvent;
  },

  async listUpcomingEvents({ page, limit }, repo = eventRepository) {
    const now = new Date();
    return repo.findPaginated({
      filter: { startsAt: { $gt: now } },
      page,
      limit,
    });
  },

  async searchUpcomingEvents(filters, repo = eventRepository) {
    const now = new Date();
    const {
      name,
      venue,
      category,
      fromDate,
      toDate,
      minPrice,
      maxPrice,
      page,
      limit,
    } = filters;

    const startsAtFilter = { $gt: now };
    if (fromDate) {
      startsAtFilter.$gte = fromDate > now ? fromDate : now;
    }
    if (toDate) {
      startsAtFilter.$lte = toDate;
    }

    const filter = {
      startsAt: startsAtFilter,
    };

    if (name) {
      filter.name = { $regex: escapeRegex(name), $options: 'i' };
    }

    if (venue) {
      filter.venue = { $regex: escapeRegex(venue), $options: 'i' };
    }

    if (category) {
      filter.category = category;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.ticketPrice = {};
      if (minPrice !== undefined) {
        filter.ticketPrice.$gte = minPrice;
      }
      if (maxPrice !== undefined) {
        filter.ticketPrice.$lte = maxPrice;
      }
    }

    return repo.findPaginated({ filter, page, limit });
  },

  async getEventById(id, repo = eventRepository) {
    const event = await repo.findById(id);
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }
    return event;
  },

  async updateEvent(id, updateData, repo = eventRepository) {
    const existingEvent = await repo.findById(id);
    if (!existingEvent) {
      throw new ApiError(404, 'Event not found');
    }

    if (
      updateData.eventCode &&
      updateData.eventCode !== existingEvent.eventCode
    ) {
      const codeOwner = await repo.findByEventCode(updateData.eventCode);
      if (codeOwner && codeOwner._id.toString() !== id) {
        throw new ApiError(409, 'Event code already exists');
      }
    }

    return repo.updateById(id, updateData);
  },

  async deleteEvent(
    id,
    { repo = eventRepository, bookingChecker = defaultBookingChecker } = {}
  ) {
    const existingEvent = await repo.findById(id);
    if (!existingEvent) {
      throw new ApiError(404, 'Event not found');
    }

    const hasConfirmed = await bookingChecker.hasConfirmedBookingsForEvent(id);
    if (hasConfirmed) {
      throw new ApiError(
        409,
        'Cannot delete an event that has confirmed bookings'
      );
    }

    const deleted = await repo.deleteById(id);
    if (repo === eventRepository) {
      await seatRepository.deleteByEventId(id);
    }
    return deleted;
  },

  async addSeats(id, seats, repo = eventRepository) {
    const updated = await repo.incrementSeats(id, seats);
    if (!updated) {
      throw new ApiError(404, 'Event not found');
    }
    return updated;
  },
};

export default eventService;
