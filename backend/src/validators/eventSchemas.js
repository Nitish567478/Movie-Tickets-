import { z } from 'zod';
import { EVENT_CATEGORIES } from '../models/Event.js';

export const MAX_PAGE_LIMIT = 50;
export const DEFAULT_PAGE_LIMIT = 10;

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const categorySchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toLowerCase() : val),
  z.enum(EVENT_CATEGORIES, {
    errorMap: () => ({
      message: `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
    }),
  })
);

const isoTimestampSchema = z
  .string({ required_error: 'startsAt is required' })
  .datetime({
    offset: true,
    message: 'startsAt must be a valid ISO 8601 timestamp with timezone',
  })
  .transform((val) => new Date(val));

const optionalQueryDateSchema = z
  .string()
  .trim()
  .min(1)
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid date format',
  })
  .transform((val) => new Date(val));

function isSafeImageUrl(val) {
  if (val === '') return true;
  if (val.startsWith('/') && !val.startsWith('//')) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const imageUrlSchema = z
  .string()
  .trim()
  .max(500, 'imageUrl must be at most 500 characters')
  .refine(isSafeImageUrl, {
    message: 'imageUrl must be a valid http(s) URL or relative path starting with /',
  });

const baseEventFields = {
  eventCode: z
    .string({ required_error: 'eventCode is required' })
    .trim()
    .min(1, 'eventCode is required')
    .max(50, 'eventCode must be at most 50 characters')
    .transform((val) => val.toUpperCase()),
  name: z
    .string({ required_error: 'name is required' })
    .trim()
    .min(1, 'name is required')
    .max(150, 'name must be at most 150 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'description must be at most 1000 characters')
    .optional()
    .default(''),
  venue: z
    .string({ required_error: 'venue is required' })
    .trim()
    .min(1, 'venue is required')
    .max(150, 'venue must be at most 150 characters'),
  theatreLocation: z
    .string()
    .trim()
    .max(150, 'theatreLocation must be at most 150 characters')
    .optional()
    .default(''),
  language: z
    .string()
    .trim()
    .max(60, 'language must be at most 60 characters')
    .optional()
    .default(''),
  genre: z
    .string()
    .trim()
    .max(80, 'genre must be at most 80 characters')
    .optional()
    .default(''),
  category: categorySchema,
  status: z.enum(['draft', 'published']).optional().default('published'),
  startsAt: isoTimestampSchema,
  durationMinutes: z
    .number()
    .int('durationMinutes must be a whole number')
    .min(1)
    .max(1000)
    .nullable()
    .optional(),
  ticketPrice: z
    .number({
      required_error: 'ticketPrice is required',
      invalid_type_error: 'ticketPrice must be a number',
    })
    .finite('ticketPrice must be a finite number')
    .min(0, 'ticketPrice cannot be negative'),
  convenienceFee: z
    .number()
    .finite('convenienceFee must be a finite number')
    .min(0, 'convenienceFee cannot be negative')
    .optional()
    .default(0),
  totalSeats: z
    .number({
      invalid_type_error: 'totalSeats must be a whole number',
    })
    .int('totalSeats must be a whole number')
    .min(0, 'totalSeats cannot be negative')
    .optional(),
  availableSeats: z
    .number({
      required_error: 'availableSeats is required',
      invalid_type_error: 'availableSeats must be a whole number',
    })
    .int('availableSeats must be a whole number')
    .min(0, 'availableSeats cannot be negative'),
  imageUrl: imageUrlSchema.optional().default(''),
};

export const createEventSchema = z
  .object(baseEventFields)
  .strip()
  .superRefine((data, ctx) => {
    if (
      data.totalSeats !== undefined &&
      data.availableSeats > data.totalSeats
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['availableSeats'],
        message: 'availableSeats cannot exceed totalSeats',
      });
    }
  });

export const updateEventSchema = z
  .object(baseEventFields)
  .partial()
  .strip()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one updatable field must be provided',
  });

export const paginationQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(MAX_PAGE_LIMIT).default(DEFAULT_PAGE_LIMIT),
  })
  .strip();

export const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().max(100).optional(),
    venue: z.string().trim().max(100).optional(),
    category: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      categorySchema.optional()
    ),
    fromDate: optionalQueryDateSchema.optional(),
    toDate: optionalQueryDateSchema.optional(),
    minPrice: z.coerce.number().finite().min(0).optional(),
    maxPrice: z.coerce.number().finite().min(0).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(MAX_PAGE_LIMIT).default(DEFAULT_PAGE_LIMIT),
  })
  .strip()
  .superRefine((data, ctx) => {
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot be greater than maxPrice',
      });
    }
    if (data.fromDate && data.toDate && data.fromDate > data.toDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fromDate'],
        message: 'fromDate cannot be after toDate',
      });
    }
  });

export const addSeatsSchema = z
  .object({
    seats: z
      .number({
        required_error: 'seats is required',
        invalid_type_error: 'seats must be a whole number',
      })
      .int('seats must be a whole number')
      .min(1, 'seats must be at least 1'),
  })
  .strip();

export const eventIdParamSchema = z
  .object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid event ID format'),
  })
  .strip();
