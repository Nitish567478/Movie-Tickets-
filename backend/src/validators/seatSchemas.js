import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

export const categoryPricesSchema = z
  .object({
    front: z.number().finite().min(0, 'front price cannot be negative'),
    middle: z.number().finite().min(0, 'middle price cannot be negative'),
    back: z.number().finite().min(0, 'back price cannot be negative'),
    corner: z.number().finite().min(0, 'corner price cannot be negative'),
    premium: z.number().finite().min(0, 'premium price cannot be negative').optional(),
  })
  .strip();

export const seatLayoutConfigSchema = z
  .object({
    rows: z.number().int().min(1).max(20),
    seatsPerRow: z.number().int().min(3).max(26),
    sections: z
      .object({
        left: z.number().int().min(0),
        middle: z.number().int().min(1),
        right: z.number().int().min(0),
      })
      .strip(),
    premiumRows: z
      .array(z.string().trim().toUpperCase().min(1).max(2))
      .optional()
      .default([]),
    cornerSectionsEnabled: z.boolean().optional().default(true),
    categoryPrices: categoryPricesSchema,
    maxSeatsPerBooking: z.number().int().min(1).max(20).optional().default(10),
    holdDurationMinutes: z.number().int().min(1).max(30).optional().default(5),
  })
  .strip()
  .superRefine((data, ctx) => {
    const sum =
      data.sections.left + data.sections.middle + data.sections.right;
    if (sum !== data.seatsPerRow) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sections'],
        message: 'Section seat counts (left + middle + right) must sum to seatsPerRow',
      });
    }
  });

export const updateSeatPricingSchema = z
  .object({
    categoryPrices: categoryPricesSchema,
  })
  .strip();

export const holdSeatsSchema = z
  .object({
    seatIds: z
      .array(objectIdSchema)
      .min(1, 'Select at least one seat')
      .max(20, 'Cannot hold more than 20 seats at once'),
  })
  .strip();

export const releaseHoldsSchema = z
  .object({
    seatIds: z.array(objectIdSchema).optional(),
  })
  .strip();

export const showtimeIdParamSchema = z
  .object({
    showtimeId: objectIdSchema,
  })
  .strip();

export const seatIdParamSchema = z
  .object({
    seatId: objectIdSchema,
  })
  .strip();

export const eventIdRouteParamSchema = z
  .object({
    eventId: objectIdSchema,
  })
  .strip();
