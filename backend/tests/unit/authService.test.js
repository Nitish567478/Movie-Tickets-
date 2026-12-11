import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import authService from '../../src/services/authService.js';

describe('authService unit tests', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'unit_test_jwt_secret_123456';
    process.env.JWT_EXPIRES_IN = '1d';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hashes password and forces role user on register', async () => {
    const repo = {
      findByEmail: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation(async (data) => ({
        _id: { toString: () => 'user-123' },
        ...data,
      })),
    };

    const result = await authService.register(
      {
        name: '  Aarav Kumar  ',
        email: 'AARAV@Example.com',
        password: 'StrongPassword123',
        role: 'admin',
      },
      repo
    );

    expect(result.user).toEqual({
      id: 'user-123',
      name: 'Aarav Kumar',
      email: 'aarav@example.com',
      role: 'user',
    });

    const createdPayload = repo.create.mock.calls[0][0];
    expect(createdPayload.role).toBe('user');
    expect(await bcrypt.compare('StrongPassword123', createdPayload.passwordHash)).toBe(
      true
    );

    const decoded = jwt.verify(result.token, process.env.JWT_SECRET);
    expect(decoded.sub).toBe('user-123');
    expect(decoded.role).toBe('user');
  });

  it('throws 409 Conflict when email is already registered', async () => {
    const repo = {
      findByEmail: vi.fn().mockResolvedValue({ _id: 'existing', email: 'a@b.com' }),
      create: vi.fn(),
    };

    await expect(
      authService.register(
        { name: 'User', email: 'a@b.com', password: 'StrongPassword123' },
        repo
      )
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('throws 401 with same message for unknown email and wrong password on login', async () => {
    const hash = await bcrypt.hash('CorrectPassword123', 10);
    const repoUnknown = {
      findByEmail: vi.fn().mockResolvedValue(null),
    };
    const repoWrongPass = {
      findByEmail: vi.fn().mockResolvedValue({
        _id: { toString: () => 'user-1' },
        name: 'User',
        email: 'a@b.com',
        role: 'user',
        passwordHash: hash,
      }),
    };

    let err1;
    let err2;
    try {
      await authService.login({ email: 'a@b.com', password: 'WrongPassword' }, repoUnknown);
    } catch (err) {
      err1 = err;
    }
    try {
      await authService.login({ email: 'a@b.com', password: 'WrongPassword' }, repoWrongPass);
    } catch (err) {
      err2 = err;
    }

    expect(err1.statusCode).toBe(401);
    expect(err2.statusCode).toBe(401);
    expect(err1.message).toBe(err2.message);
  });
});
