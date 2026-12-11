import { describe, expect, it } from 'vitest';
import {
  buildSeatGrid,
  calculateSeatsTotal,
  validateLayoutConfig,
} from '../../src/services/seatService.js';

describe('seatService layout and pricing unit tests', () => {
  it('validates that left + middle + right sections sum to seatsPerRow', () => {
    expect(() =>
      validateLayoutConfig({
        rows: 8,
        seatsPerRow: 10,
        sections: { left: 2, middle: 5, right: 2 },
        categoryPrices: { front: 150, middle: 250, back: 200, corner: 180 },
      })
    ).toThrow(/sum/i);

    expect(() =>
      validateLayoutConfig({
        rows: 8,
        seatsPerRow: 10,
        sections: { left: 2, middle: 6, right: 2 },
        categoryPrices: { front: 150, middle: 250, back: 200, corner: 180 },
      })
    ).not.toThrow();
  });

  it('builds configurable theatre grid with row labels, sections, categories, and dynamic prices', () => {
    const seats = buildSeatGrid({
      eventId: 'evt-1',
      showtime: new Date('2027-06-18T18:30:00.000Z'),
      seatConfig: {
        rows: 6,
        seatsPerRow: 7,
        sections: { left: 2, middle: 3, right: 2 },
        categoryPrices: { front: 150, middle: 250, back: 200, corner: 180 },
      },
    });

    expect(seats).toHaveLength(42);

    const a1 = seats.find((s) => s.seatNumber === 'A1');
    const a3 = seats.find((s) => s.seatNumber === 'A3');
    const c4 = seats.find((s) => s.seatNumber === 'C4');
    const f4 = seats.find((s) => s.seatNumber === 'F4');
    const f7 = seats.find((s) => s.seatNumber === 'F7');

    expect(a1).toMatchObject({
      row: 'A',
      column: 1,
      section: 'left',
      category: 'corner',
      price: 180,
      status: 'available',
    });
    expect(a3).toMatchObject({
      row: 'A',
      column: 3,
      section: 'middle',
      category: 'front',
      price: 150,
    });
    expect(c4).toMatchObject({
      row: 'C',
      column: 4,
      section: 'middle',
      category: 'middle',
      price: 250,
    });
    expect(f4).toMatchObject({
      row: 'F',
      column: 4,
      section: 'middle',
      category: 'back',
      price: 200,
    });
    expect(f7).toMatchObject({
      row: 'F',
      column: 7,
      section: 'right',
      category: 'corner',
      price: 180,
    });
  });

  it('allows any category (such as front or corner) to be priced independently', () => {
    const seats = buildSeatGrid({
      eventId: 'evt-2',
      showtime: new Date('2027-06-18T18:30:00.000Z'),
      seatConfig: {
        rows: 4,
        seatsPerRow: 6,
        sections: { left: 1, middle: 4, right: 1 },
        categoryPrices: { front: 600, middle: 300, back: 200, corner: 900 },
      },
    });

    const a1 = seats.find((s) => s.seatNumber === 'A1');
    const a2 = seats.find((s) => s.seatNumber === 'A2');
    expect(a1.price).toBe(900);
    expect(a2.price).toBe(600);
    expect(calculateSeatsTotal([a1, a2])).toBe(1500);
  });
});
