import asyncHandler from '../utils/asyncHandler.js';
import seatService from '../services/seatService.js';

export const getEventShowtimes = asyncHandler(async (req, res) => {
  const result = await seatService.getShowtimesForEvent(req.params.eventId);

  res.status(200).json({
    success: true,
    message: 'Showtimes retrieved',
    data: result,
  });
});

export const getShowtimeSeats = asyncHandler(async (req, res) => {
  const result = await seatService.getShowtimeSeats(req.params.showtimeId);

  res.status(200).json({
    success: true,
    message: 'Showtime seating layout retrieved',
    data: result,
  });
});

export const holdShowtimeSeats = asyncHandler(async (req, res) => {
  const result = await seatService.holdSeats(
    req.user.id,
    req.params.showtimeId,
    req.body.seatIds
  );

  res.status(200).json({
    success: true,
    message: 'Seats temporarily held',
    data: result,
  });
});

export const releaseShowtimeSeatHolds = asyncHandler(async (req, res) => {
  const result = await seatService.releaseHolds(
    req.user.id,
    req.params.showtimeId,
    req.body?.seatIds || []
  );

  res.status(200).json({
    success: true,
    message: 'Seat holds released',
    data: result,
  });
});
