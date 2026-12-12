import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import ApiError from '../utils/ApiError.js';
import userRepository from '../repositories/userRepository.js';
import Setting from '../models/Setting.js';

const SALT_ROUNDS = 10;

export function toSafeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new ApiError(500, 'Authentication configuration error');
  }
  return secret;
}

function signAuthToken(user) {
  const secret = getJwtSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN || '1d';
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    secret,
    { expiresIn }
  );
}

export const authService = {
  async register({ name, email, password }, repo = userRepository) {
    if (mongoose.connection.readyState === 1) {
      const platformSetting = await Setting.findOne({ key: 'platform' })
        .lean()
        .exec();
      if (platformSetting && platformSetting.allowNewRegistrations === false) {
        throw new ApiError(
          403,
          'New registrations are currently disabled by administrator'
        );
      }
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await repo.findByEmail(normalizedEmail);
    if (existing) {
      throw new ApiError(409, 'Email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Public self-registration always assigns the standard user role.
    const createdUser = await repo.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'user',
    });

    const token = signAuthToken(createdUser);
    return {
      user: toSafeUser(createdUser),
      token,
    };
  },

  async login({ email, password }, repo = userRepository) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await repo.findByEmail(normalizedEmail, {
      includePassword: true,
    });

    if (!user) {
      throw new ApiError(401, 'Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new ApiError(401, 'Invalid email or password');
    }

    if (user.isActive === false) {
      throw new ApiError(403, 'This account has been deactivated');
    }

    const token = signAuthToken(user);
    return {
      user: toSafeUser(user),
      token,
    };
  },
};

export default authService;
