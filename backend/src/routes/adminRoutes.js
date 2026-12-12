import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorizeAdmin from '../middleware/authorizeAdmin.js';
import validateRequest from '../middleware/validateRequest.js';
import {
  seatIdParamSchema,
  seatLayoutConfigSchema,
  showtimeIdParamSchema,
  updateSeatPricingSchema,
} from '../validators/seatSchemas.js';
import {
  adminAnalyticsQuerySchema,
  adminEventIdParamSchema,
  adminUserIdParamSchema,
  adminUsersQuerySchema,
  updateAdminEventStatusSchema,
  updateAdminSettingsSchema,
  updateAdminUserStatusSchema,
} from '../validators/adminSchemas.js';
import { uploadEventPoster } from '../middleware/uploadEventPoster.js';
import {
  blockAdminSeat,
  getAdminAnalytics,
  getAdminBookings,
  getAdminSeats,
  getAdminSettings,
  getAdminUser,
  getAdminUsers,
  getDashboard,
  updateAdminEventStatus,
  updateAdminSettings,
  unblockAdminSeat,
  updateAdminUserStatus,
  uploadAdminEventPoster,
  updateShowtimeLayout,
  updateShowtimePricing,
} from '../controllers/adminController.js';

const router = Router();

router.use(authenticate, authorizeAdmin);

router.get('/dashboard', getDashboard);
router.patch(
  '/events/:eventId/status',
  validateRequest(adminEventIdParamSchema, 'params'),
  validateRequest(updateAdminEventStatusSchema),
  updateAdminEventStatus
);
router.post(
  '/events/:eventId/poster',
  validateRequest(adminEventIdParamSchema, 'params'),
  uploadEventPoster,
  uploadAdminEventPoster
);
router.get('/seats', getAdminSeats);
router.get('/bookings', getAdminBookings);
router.get(
  '/users',
  validateRequest(adminUsersQuerySchema, 'query'),
  getAdminUsers
);
router.get(
  '/users/:userId',
  validateRequest(adminUserIdParamSchema, 'params'),
  getAdminUser
);
router.patch(
  '/users/:userId/status',
  validateRequest(adminUserIdParamSchema, 'params'),
  validateRequest(updateAdminUserStatusSchema),
  updateAdminUserStatus
);
router.get(
  '/analytics',
  validateRequest(adminAnalyticsQuerySchema, 'query'),
  getAdminAnalytics
);

router.put(
  '/seats/:seatId/block',
  validateRequest(seatIdParamSchema, 'params'),
  blockAdminSeat
);

router.put(
  '/seats/:seatId/unblock',
  validateRequest(seatIdParamSchema, 'params'),
  unblockAdminSeat
);

router.put(
  '/showtimes/:showtimeId/layout',
  validateRequest(showtimeIdParamSchema, 'params'),
  validateRequest(seatLayoutConfigSchema),
  updateShowtimeLayout
);

router.patch(
  '/showtimes/:showtimeId/pricing',
  validateRequest(showtimeIdParamSchema, 'params'),
  validateRequest(updateSeatPricingSchema),
  updateShowtimePricing
);

router.get('/settings', getAdminSettings);
router.put(
  '/settings',
  validateRequest(updateAdminSettingsSchema),
  updateAdminSettings
);

export default router;
