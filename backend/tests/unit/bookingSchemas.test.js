import { describe, expect, it } from 'vitest';
import {
  bookTicketsSchema,
  bookingIdParamSchema,
} from '../../src/validators/bookingSchemas.js';

describe('Booking validation schemas', () => {
  it('accepts positive whole number tickets and strips extra fields', () => {
    const parsed = bookTicketsSchema.parse({
      tickets: 3,
      totalPrice: 0,
      user: 'spoofed-user',
      status: 'confirmed',
    });

    expect(parsed).toEqual({ tickets: 3 });
  });

  it('rejects 0, negative, fractional, and non-numeric ticket quantities', () => {
    expect(bookTicketsSchema.safeParse({ tickets: 0 }).success).toBe(false);
    expect(bookTicketsSchema.safeParse({ tickets: -2 }).success).toBe(false);
    expect(bookTicketsSchema.safeParse({ tickets: 1.5 }).success).toBe(false);
    expect(bookTicketsSchema.safeParse({ tickets: '2' }).success).toBe(false);
    expect(bookTicketsSchema.safeParse({ tickets: 'abc' }).success).toBe(false);
    expect(bookTicketsSchema.safeParse({}).success).toBe(false);
  });

  it('validates booking ObjectId parameter', () => {
    expect(
      bookingIdParamSchema.safeParse({ id: '507f1f77bcf86cd799439011' }).success
    ).toBe(true);
    expect(bookingIdParamSchema.safeParse({ id: 'invalid-id' }).success).toBe(
      false
    );
  });
});
