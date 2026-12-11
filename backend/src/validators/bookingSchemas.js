import { z } from 'zod';

export const bookTicketsSchema = z
  .object({
    tickets: z
      .number({
        required_error: 'tickets is required',
        invalid_type_error: 'tickets must be a whole number',
      })
      .int('tickets must be a whole number')
      .min(1, 'tickets must be at least 1'),
  })
  .strip();

export const bookingIdParamSchema = z
  .object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid booking ID format'),
  })
  .strip();

export const confirmBookingSchema = z
  .object({
    showtimeId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, 'Invalid showtime ID format'),
    seatIds: z
      .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid seat ID format'))
      .min(1, 'Select at least one seat')
      .max(20, 'Cannot book more than 20 seats at once'),
    requestedQuantity: z
      .number()
      .int('requestedQuantity must be a whole number')
      .min(1)
      .max(20)
      .optional(),
  })
  .strip();
