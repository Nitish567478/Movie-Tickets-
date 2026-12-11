import asyncHandler from '../utils/asyncHandler.js';
import seatService from '../services/seatService.js';

export const getEventSeats = asyncHandler(async (req, res) => {
  const result = await seatService.getEventSeats(req.params.eventId);

  res.status(200).json({
    success: true,
    message: 'Event seating layout retrieved',
    data: result,
  });
});

export const holdSeats = asyncHandler(async (req, res) => {
  const result = await seatService.holdSeats(
    req.user.id,
    req.params.eventId,
    req.body.seatIds
  );

  res.status(200).json({
    success: true,
    message: 'Seats temporarily held',
    data: result,
  });
});

export const releaseHolds = asyncHandler(async (req, res) => {
  const result = await seatService.releaseHolds(
    req.user.id,
    req.params.eventId,
    req.body?.seatIds || []
  );

  res.status(200).json({
    success: true,
    message: 'Seat holds released',
    data: result,
  });
});

export const updateSeatLayout = asyncHandler(async (req, res) => {
  const result = await seatService.updateSeatLayout(
    req.params.eventId,
    req.body
  );

  res.status(200).json({
    success: true,
    message: 'Seat layout updated successfully',
    data: result,
  });
});

export const updateSeatPricing = asyncHandler(async (req, res) => {
  const result = await seatService.updateSeatPricing(
    req.params.eventId,
    req.body.categoryPrices
  );

  res.status(200).json({
    success: true,
    message: 'Seat category pricing updated for future bookings',
    data: result,
  });
});
