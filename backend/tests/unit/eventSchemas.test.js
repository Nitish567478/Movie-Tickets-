import { describe, expect, it } from 'vitest';
import {
  createEventSchema,
  updateEventSchema,
  searchEventsQuerySchema,
  addSeatsSchema,
  escapeRegex,
} from '../../src/validators/eventSchemas.js';

describe('Event validation schemas', () => {
  describe('createEventSchema', () => {
    it('normalizes eventCode and category and accepts valid event payload', () => {
      const parsed = createEventSchema.parse({
        eventCode: '  music-2027-001 ',
        name: '  Summer Music Festival ',
        venue: '  City Arena ',
        category: 'CONCERT',
        startsAt: '2027-06-20T18:30:00.000Z',
        ticketPrice: 750,
        availableSeats: 200,
      });

      expect(parsed.eventCode).toBe('MUSIC-2027-001');
      expect(parsed.name).toBe('Summer Music Festival');
      expect(parsed.venue).toBe('City Arena');
      expect(parsed.category).toBe('concert');
      expect(parsed.startsAt).toBeInstanceOf(Date);
      expect(parsed.ticketPrice).toBe(750);
      expect(parsed.availableSeats).toBe(200);
    });

    it('accepts movie category and safe imageUrl while rejecting unsafe javascript URLs', () => {
      const valid = createEventSchema.parse({
        eventCode: 'MOV-2027-001',
        name: 'Spider-Man: Beyond the Spider-Verse',
        venue: 'IMAX Dome',
        category: 'movie',
        startsAt: '2027-06-18T18:30:00.000Z',
        ticketPrice: 450,
        availableSeats: 180,
        imageUrl: '/posters/spider-verse.png',
      });
      expect(valid.category).toBe('movie');
      expect(valid.imageUrl).toBe('/posters/spider-verse.png');

      const unsafe = createEventSchema.safeParse({
        eventCode: 'MOV-BAD',
        name: 'Bad Movie',
        venue: 'Hall',
        category: 'movie',
        startsAt: '2027-06-18T18:30:00.000Z',
        ticketPrice: 100,
        availableSeats: 10,
        imageUrl: 'javascript:alert(1)',
      });
      expect(unsafe.success).toBe(false);
    });

    it('rejects negative price, fractional seats, invalid date, and unsupported category', () => {
      const result = createEventSchema.safeParse({
        eventCode: 'BAD-1',
        name: 'Bad Event',
        venue: 'Hall',
        category: 'unknown-category',
        startsAt: 'not-a-date',
        ticketPrice: -10,
        availableSeats: 12.5,
      });

      expect(result.success).toBe(false);
      expect(result.error.issues.length).toBeGreaterThanOrEqual(4);
    });

    it('requires timezone-aware ISO 8601 timestamp', () => {
      const result = createEventSchema.safeParse({
        eventCode: 'TZ-1',
        name: 'Timezone Event',
        venue: 'Hall',
        category: 'concert',
        startsAt: '2027-06-20T18:30:00',
        ticketPrice: 100,
        availableSeats: 10,
      });

      expect(result.success).toBe(false);
    });
  });

  describe('updateEventSchema', () => {
    it('strips _id and timestamps and validates partial updates', () => {
      const parsed = updateEventSchema.parse({
        _id: '507f1f77bcf86cd799439011',
        createdAt: '2020-01-01T00:00:00.000Z',
        name: 'Updated Name',
        ticketPrice: 500,
      });

      expect(parsed).toEqual({
        name: 'Updated Name',
        ticketPrice: 500,
      });
    });

    it('rejects empty update payload', () => {
      const result = updateEventSchema.safeParse({});
      expect(result.success).toBe(false);
    });
  });

  describe('searchEventsQuerySchema', () => {
    it('rejects minPrice > maxPrice and fromDate > toDate', () => {
      const priceResult = searchEventsQuerySchema.safeParse({
        minPrice: '500',
        maxPrice: '100',
      });
      const dateResult = searchEventsQuerySchema.safeParse({
        fromDate: '2027-07-01T00:00:00.000Z',
        toDate: '2027-06-01T00:00:00.000Z',
      });

      expect(priceResult.success).toBe(false);
      expect(dateResult.success).toBe(false);
    });

    it('escapes regex metacharacters safely', () => {
      expect(escapeRegex('Rock (Live) + [VIP].*$')).toBe(
        'Rock \\(Live\\) \\+ \\[VIP\\]\\.\\*\\$'
      );
    });
  });

  describe('addSeatsSchema', () => {
    it('accepts positive whole numbers and rejects 0, negative, or fractional seats', () => {
      expect(addSeatsSchema.parse({ seats: 50 })).toEqual({ seats: 50 });
      expect(addSeatsSchema.safeParse({ seats: 0 }).success).toBe(false);
      expect(addSeatsSchema.safeParse({ seats: -5 }).success).toBe(false);
      expect(addSeatsSchema.safeParse({ seats: 2.5 }).success).toBe(false);
      expect(addSeatsSchema.safeParse({ seats: '10' }).success).toBe(false);
    });
  });
});
