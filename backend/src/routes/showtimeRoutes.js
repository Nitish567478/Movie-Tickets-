import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import validateRequest from '../middleware/validateRequest.js';
import {
  holdSeatsSchema,
  releaseHoldsSchema,
  showtimeIdParamSchema,
} from '../validators/seatSchemas.js';
import {
  getShowtimeSeats,
  holdShowtimeSeats,
  releaseShowtimeSeatHolds,
} from '../controllers/showtimeController.js';

const router = Router();

router.get(
  '/:showtimeId/seats',
  validateRequest(showtimeIdParamSchema, 'params'),
  getShowtimeSeats
);

router.post(
  '/:showtimeId/seats/hold',
  authenticate,
  validateRequest(showtimeIdParamSchema, 'params'),
  validateRequest(holdSeatsSchema),
  holdShowtimeSeats
);

router.delete(
  '/:showtimeId/seats/hold',
  authenticate,
  validateRequest(showtimeIdParamSchema, 'params'),
  validateRequest(releaseHoldsSchema),
  releaseShowtimeSeatHolds
);

export default router;
