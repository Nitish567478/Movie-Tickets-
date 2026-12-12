import jwt from 'jsonwebtoken';
import ApiError from '../utils/ApiError.js';
import userRepository from '../repositories/userRepository.js';
import { toSafeUser } from '../services/authService.js';

export const authenticate = async (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new ApiError(401, 'Authentication token is missing'));
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return next(new ApiError(401, 'Authentication token is missing'));
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return next(new ApiError(500, 'Authentication configuration error'));
    }

    let payload;
    try {
      payload = jwt.verify(token, secret);
    } catch {
      return next(new ApiError(401, 'Invalid or expired authentication token'));
    }

    if (!payload?.sub) {
      return next(new ApiError(401, 'Invalid authentication token'));
    }

    const user = await userRepository.findById(payload.sub);
    if (!user) {
      return next(new ApiError(401, 'Authentication token is no longer valid'));
    }
    if (user.isActive === false) {
      return next(new ApiError(403, 'This account has been deactivated'));
    }

    req.user = toSafeUser(user);
    return next();
  } catch (err) {
    return next(err);
  }
};

export default authenticate;
