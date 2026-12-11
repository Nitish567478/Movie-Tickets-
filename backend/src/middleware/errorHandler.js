import ApiError from '../utils/ApiError.js';

export const errorHandler = (err, _req, res, _next) => {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err.errors || [],
    });
  }

  if (err?.code === 11000) {
    const keyField = Object.keys(err.keyPattern || err.keyValue || {})[0];
    const message =
      keyField === 'email'
        ? 'Email is already registered'
        : keyField === 'eventCode'
          ? 'Event code already exists'
          : 'Duplicate resource conflict';

    return res.status(409).json({
      success: false,
      message,
      errors: keyField ? [{ field: keyField, message }] : [],
    });
  }

  if (err?.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid resource identifier',
      errors: [{ field: err.path || 'id', message: 'Invalid ID format' }],
    });
  }

  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token',
      errors: [],
    });
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err?.message || err);
  }

  return res.status(500).json({
    success: false,
    message: 'Internal server error',
    errors: [],
  });
};

export default errorHandler;
