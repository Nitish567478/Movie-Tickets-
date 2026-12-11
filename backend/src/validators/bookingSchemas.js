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
