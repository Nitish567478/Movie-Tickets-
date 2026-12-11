import { describe, expect, it } from 'vitest';
import {
  buildShowtimeSeatGrid,
  calculateSeatTotals,
  validateSeatConfig,
} from '../../src/services/seatService.js';

describe('seatService layout and pricing unit tests', () => {
  it('validates that left + middle + right section counts sum to seatsPerRow', () => {
    expect(() =>
      validateSeatConfig({
        rows: 6,
        seatsPerRow: 10,
        sections: { left: 2, middle: 5, right: 2 },
        categoryPrices: {
          front: 150,
          middle: 250,
          back: 200,
          corner: 180,
          premium: 350,
        },
      })
    ).toThrow(/sum/i);

    expect(() =>
      validateSeatConfig({
        rows: 6,
        seatsPerRow: 10,
        sections: { left: 2, middle: 6, right: 2 },
        categoryPrices: {
          front: 150,
          middle: 250,
          back: 200,
          corner: 180,
          premium: 350,
        },
      })
    ).not.toThrow();
  });

  it('builds configurable seat layout with front, middle, back, corner, and premium categories', () => {
    const seats = buildShowtimeSeatGrid({
      eventId: 'evt-1',
      showtimeId: 'show-1',
      seatConfig: {
        rows: 6,
        seatsPerRow: 7,
        sections: { left: 2, middle: 3, right: 2 },
        premiumRows: ['F'],
        categoryPrices: {
          front: 150,
          middle: 250,
          back: 200,
          corner: 180,
          premium: 350,
        },
      },
    });

    expect(seats).toHaveLength(42);

    const a1 = seats.find((s) => s.seatNumber === 'A1');
    const a3 = seats.find((s) => s.seatNumber === 'A3');
    const c4 = seats.find((s) => s.seatNumber === 'C4');
    const e4 = seats.find((s) => s.seatNumber === 'E4');
    const f4 = seats.find((s) => s.seatNumber === 'F4');
    const f7 = seats.find((s) => s.seatNumber === 'F7');

    expect(a1).toMatchObject({
      row: 'A',
      section: 'left',
      category: 'corner',
      price: 180,
      status: 'available',
    });
    expect(a3).toMatchObject({
      row: 'A',
      section: 'middle',
      category: 'front',
      price: 150,
    });
    expect(c4).toMatchObject({
      row: 'C',
      section: 'middle',
      category: 'middle',
      price: 250,
    });
    expect(e4).toMatchObject({
      row: 'E',
      section: 'middle',
      category: 'back',
      price: 200,
    });
    expect(f4).toMatchObject({
      row: 'F',
      section: 'middle',
      category: 'premium',
      price: 350,
    });
    expect(f7).toMatchObject({
      row: 'F',
      section: 'right',
      category: 'corner',
      price: 180,
    });
  });

  it('calculates subtotal, optional charges, and total on the server from DB seat prices', () => {
    const totals = calculateSeatTotals(
      [{ price: 150 }, { price: 250 }, { price: 180 }],
      25
    );
    expect(totals).toEqual({
      subtotal: 580,
      charges: 25,
      totalPrice: 605,
    });
  });
});
