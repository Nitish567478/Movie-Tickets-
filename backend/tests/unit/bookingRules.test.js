import { describe, expect, it } from 'vitest';
import {
  calculateBookingTotal,
  canCancelBooking,
  canBookEvent,
} from '../../src/services/bookingService.js';

describe('Booking business rules', () => {
  it('calculates totalPrice accurately using server-side ticketPrice snapshot', () => {
    expect(calculateBookingTotal(750, 2)).toBe(1500);
    expect(calculateBookingTotal(19.99, 3)).toBe(59.97);
    expect(calculateBookingTotal(0, 5)).toBe(0);
  });

  it('checks event booking eligibility against server time and available seats', () => {
    const now = new Date('2027-05-01T12:00:00.000Z');
    const futureEvent = {
      startsAt: new Date('2027-05-02T12:00:00.000Z'),
      availableSeats: 5,
    };
    const pastEvent = {
      startsAt: new Date('2027-05-01T11:59:59.000Z'),
      availableSeats: 5,
    };

    expect(canBookEvent(futureEvent, 3, now)).toEqual({ ok: true });
    expect(canBookEvent(pastEvent, 1, now)).toMatchObject({
      ok: false,
      statusCode: 409,
    });
    expect(canBookEvent(futureEvent, 6, now)).toMatchObject({
      ok: false,
      statusCode: 409,
    });
  });

  it('enforces booking ownership, confirmed status, and pre-start time for cancellation', () => {
    const now = new Date('2027-05-01T12:00:00.000Z');
    const futureEvent = { startsAt: new Date('2027-05-02T12:00:00.000Z') };
    const pastEvent = { startsAt: new Date('2027-05-01T10:00:00.000Z') };

    const confirmedBooking = {
      user: { toString: () => 'user-1' },
      status: 'confirmed',
    };

    expect(canCancelBooking(confirmedBooking, futureEvent, 'user-1', now)).toEqual({
      ok: true,
    });
    expect(
      canCancelBooking(confirmedBooking, futureEvent, 'user-2', now)
    ).toMatchObject({ ok: false, statusCode: 403 });
    expect(
      canCancelBooking(
        { ...confirmedBooking, status: 'cancelled' },
        futureEvent,
        'user-1',
        now
      )
    ).toMatchObject({ ok: false, statusCode: 409 });
    expect(
      canCancelBooking(confirmedBooking, pastEvent, 'user-1', now)
    ).toMatchObject({ ok: false, statusCode: 409 });
  });
});
