import asyncHandler from '../utils/asyncHandler.js';
import bookingService from '../services/bookingService.js';

export const bookTickets = asyncHandler(async (req, res) => {
  const result = await bookingService.bookTickets(
    req.user.id,
    req.params.id,
    req.body.tickets
  );

  res.status(201).json({
    success: true,
    message: 'Booking confirmed',
    data: result,
  });
});

export const confirmBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.confirmSeatBooking(
    req.user.id,
    req.body.eventId,
    req.body.seatIds
  );

  res.status(201).json({
    success: true,
    message: 'Booking confirmed',
    data: result,
  });
});

export const getMyBookings = asyncHandler(async (req, res) => {
  const result = await bookingService.getMyBookings(req.user.id, req.query);

  res.status(200).json({
    success: true,
    message: 'Bookings retrieved',
    data: result,
  });
});

export const cancelBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.cancelBooking(req.user.id, req.params.id);

  res.status(200).json({
    success: true,
    message: 'Booking cancelled and seats restored',
    data: result,
  });
});
