import asyncHandler from '../utils/asyncHandler.js';
import adminService from '../services/adminService.js';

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
