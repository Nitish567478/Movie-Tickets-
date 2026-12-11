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
  blockAdminSeat,
  getAdminAnalytics,
  getAdminBookings,
  getAdminSeats,
  getDashboard,
  unblockAdminSeat,
  updateShowtimeLayout,
  updateShowtimePricing,
} from '../controllers/adminController.js';

const router = Router();

router.use(authenticate, authorizeAdmin);

router.get('/dashboard', getDashboard);
router.get('/seats', getAdminSeats);
router.get('/bookings', getAdminBookings);
router.get('/analytics', getAdminAnalytics);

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

export default router;
