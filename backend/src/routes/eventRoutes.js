import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorizeAdmin from '../middleware/authorizeAdmin.js';
import validateRequest from '../middleware/validateRequest.js';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  paginationQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/eventSchemas.js';
import { bookTicketsSchema } from '../validators/bookingSchemas.js';
import { eventIdRouteParamSchema } from '../validators/seatSchemas.js';
import {
  addSeats,
  createEvent,
  deleteEvent,
  getEventById,
  listUpcomingEvents,
  searchUpcomingEvents,
  updateEvent,
} from '../controllers/eventController.js';
import { bookTickets } from '../controllers/bookingController.js';
import { getEventShowtimes } from '../controllers/showtimeController.js';

const router = Router();

router.get('/', validateRequest(paginationQuerySchema, 'query'), listUpcomingEvents);
router.get(
  '/search',
  validateRequest(searchEventsQuerySchema, 'query'),
  searchUpcomingEvents
);
router.get(
  '/:eventId/showtimes',
  validateRequest(eventIdRouteParamSchema, 'params'),
  getEventShowtimes
);
router.get('/:id', validateRequest(eventIdParamSchema, 'params'), getEventById);

router.post(
  '/',
  authenticate,
  authorizeAdmin,
  validateRequest(createEventSchema),
  createEvent
);

router.put(
  '/:id',
  authenticate,
  authorizeAdmin,
  validateRequest(eventIdParamSchema, 'params'),
  validateRequest(updateEventSchema),
  updateEvent
);

router.delete(
  '/:id',
  authenticate,
  authorizeAdmin,
  validateRequest(eventIdParamSchema, 'params'),
  deleteEvent
);

router.post(
  '/:id/add-seats',
  authenticate,
  authorizeAdmin,
  validateRequest(eventIdParamSchema, 'params'),
  validateRequest(addSeatsSchema),
  addSeats
);

router.post(
  '/:id/book',
  authenticate,
  validateRequest(eventIdParamSchema, 'params'),
  validateRequest(bookTicketsSchema),
  bookTickets
);

export default router;
