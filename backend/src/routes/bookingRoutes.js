import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import validateRequest from '../middleware/validateRequest.js';
import { paginationQuerySchema } from '../validators/eventSchemas.js';
import { bookingIdParamSchema } from '../validators/bookingSchemas.js';
import {
  cancelBooking,
  getMyBookings,
} from '../controllers/bookingController.js';

const router = Router();

router.get(
  '/me',
  authenticate,
  validateRequest(paginationQuerySchema, 'query'),
  getMyBookings
);

router.post(
  '/:id/cancel',
  authenticate,
  validateRequest(bookingIdParamSchema, 'params'),
  cancelBooking
);

export default router;
