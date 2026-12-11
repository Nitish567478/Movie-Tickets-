import asyncHandler from '../utils/asyncHandler.js';
import adminService from '../services/adminService.js';
import seatService from '../services/seatService.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const { search = '', category = '' } = req.query;
  const data = await adminService.getDashboardData({
    search: typeof search === 'string' ? search.slice(0, 100) : '',
    category: typeof category === 'string' ? category : '',
  });

  res.status(200).json({
    success: true,
    message: 'Admin dashboard retrieved',
    data,
  });
});

export const getAdminSeats = asyncHandler(async (req, res) => {
  const { eventId = '', showtimeId = '' } = req.query;
  const data = await adminService.getAdminSeats({ eventId, showtimeId });

  res.status(200).json({
    success: true,
    message: 'Admin seat inventory retrieved',
    data,
  });
});

export const getAdminBookings = asyncHandler(async (req, res) => {
  const data = await adminService.getAdminBookings(req.query);

  res.status(200).json({
    success: true,
    message: 'Admin bookings retrieved',
    data,
  });
});

export const getAdminAnalytics = asyncHandler(async (_req, res) => {
  const data = await adminService.getAdminAnalytics();

  res.status(200).json({
    success: true,
    message: 'Admin analytics retrieved',
    data,
  });
});

export const blockAdminSeat = asyncHandler(async (req, res) => {
  const data = await seatService.blockSeat(req.user.id, req.params.seatId);

  res.status(200).json({
    success: true,
    message: 'Seat blocked successfully',
    data,
  });
});

export const unblockAdminSeat = asyncHandler(async (req, res) => {
  const data = await seatService.unblockSeat(req.user.id, req.params.seatId);

  res.status(200).json({
    success: true,
    message: 'Seat unblocked successfully',
    data,
  });
});

export const updateShowtimeLayout = asyncHandler(async (req, res) => {
  const data = await seatService.updateShowtimeLayout(
    req.user.id,
    req.params.showtimeId,
    req.body
  );

  res.status(200).json({
    success: true,
    message: 'Showtime seat layout updated',
    data,
  });
});

export const updateShowtimePricing = asyncHandler(async (req, res) => {
  const data = await seatService.updateShowtimePricing(
    req.user.id,
    req.params.showtimeId,
    req.body.categoryPrices
  );

  res.status(200).json({
    success: true,
    message: 'Showtime seat pricing updated for future bookings',
    data,
  });
});
