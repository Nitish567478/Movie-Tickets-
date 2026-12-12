import { unlink } from 'node:fs/promises';
import asyncHandler from '../utils/asyncHandler.js';
import adminService from '../services/adminService.js';
import eventService from '../services/eventService.js';
import seatService from '../services/seatService.js';
import ApiError from '../utils/ApiError.js';
import { getUploadedPosterUrl } from '../middleware/uploadEventPoster.js';

export const updateAdminEventStatus = asyncHandler(async (req, res) => {
  const event = await eventService.updateEvent(req.params.eventId, {
    status: req.body.status,
  });

  res.status(200).json({
    success: true,
    message: `Event ${req.body.status} successfully`,
    data: { event },
  });
});

export const uploadAdminEventPoster = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'A poster image is required');
  }

  try {
    const event = await eventService.updateEvent(req.params.eventId, {
      imageUrl: getUploadedPosterUrl(req.file.filename),
    });

    res.status(200).json({
      success: true,
      message: 'Event poster uploaded successfully',
      data: { event },
    });
  } catch (error) {
    try {
      await unlink(req.file.path);
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') {
        console.error('Failed to remove an unassociated poster upload:', cleanupError.message);
      }
    }
    throw error;
  }
});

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

export const getAdminUsers = asyncHandler(async (req, res) => {
  const data = await adminService.getAdminUsers(req.query);

  res.status(200).json({
    success: true,
    message: 'Admin users retrieved',
    data,
  });
});

export const getAdminUser = asyncHandler(async (req, res) => {
  const data = await adminService.getAdminUser(req.params.userId);

  res.status(200).json({
    success: true,
    message: 'Admin user details retrieved',
    data,
  });
});

export const updateAdminUserStatus = asyncHandler(async (req, res) => {
  const data = await adminService.updateAdminUserStatus(
    req.user.id,
    req.params.userId,
    req.body.isActive
  );

  res.status(200).json({
    success: true,
    message: `User ${req.body.isActive ? 'activated' : 'deactivated'}`,
    data,
  });
});

export const getAdminAnalytics = asyncHandler(async (req, res) => {
  const data = await adminService.getAdminAnalytics(req.query);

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

export const getAdminSettings = asyncHandler(async (req, res) => {
  const data = await adminService.getAdminSettings(req.user.id);

  res.status(200).json({
    success: true,
    message: 'Admin settings retrieved',
    data,
  });
});

export const updateAdminSettings = asyncHandler(async (req, res) => {
  const data = await adminService.updateAdminSettings(req.user.id, req.body);

  res.status(200).json({
    success: true,
    message: 'Admin settings updated successfully',
    data,
  });
});
