import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid user ID');

export const adminUserIdParamSchema = z.object({
  userId: objectId,
});

export const adminEventIdParamSchema = z.object({
  eventId: objectId,
});

export const updateAdminEventStatusSchema = z.object({
  status: z.enum(['draft', 'published']),
});

export const adminUsersQuerySchema = z
  .object({
    search: z.string().trim().max(100).default(''),
    status: z.enum(['all', 'active', 'inactive']).default('all'),
    role: z.enum(['all', 'user', 'admin']).default('all'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strip();

export const updateAdminUserStatusSchema = z.object({
  isActive: z.boolean(),
});

const optionalDate = z
  .string()
  .datetime({ offset: true })
  .optional();

export const adminAnalyticsQuerySchema = z
  .object({
    fromDate: optionalDate,
    toDate: optionalDate,
  })
  .strip()
  .superRefine((query, context) => {
    if (
      query.fromDate &&
      query.toDate &&
      new Date(query.fromDate) > new Date(query.toDate)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fromDate'],
        message: 'fromDate cannot be after toDate',
      });
    }
  });

export const updateAdminSettingsSchema = z
  .object({
    maxTicketsPerBooking: z.coerce.number().int().min(1).max(20).optional(),
    seatHoldDurationMinutes: z.coerce.number().int().min(1).max(30).optional(),
    defaultEventVisibility: z.enum(['published', 'draft']).optional(),
    allowNewRegistrations: z.boolean().optional(),
    adminName: z.string().trim().min(2).max(100).optional(),
    adminEmail: z.string().trim().email('Valid email is required').optional(),
    currentPassword: z.string().optional(),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128)
      .optional(),
  })
  .strip()
  .superRefine((data, context) => {
    if (data.newPassword && !data.currentPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['currentPassword'],
        message: 'Current password is required to set a new password',
      });
    }
  });
