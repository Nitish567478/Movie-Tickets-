import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import {
  clearTestDb,
  connectTestDb,
  disconnectTestDb,
} from '../helpers/testDb.js';

describe('POST /api/auth/register', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = 'test_jwt_secret_for_vitest_only_123456';
    process.env.JWT_EXPIRES_IN = '1d';
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('registers a valid user, hashes password, normalizes fields, and returns a JWT', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '  Aarav Kumar  ',
      email: '  Aarav@Example.COM ',
      password: 'StrongPassword123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBeTruthy();
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user).toEqual({
      id: expect.any(String),
      name: 'Aarav Kumar',
      email: 'aarav@example.com',
      role: 'user',
    });
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const storedUser = await User.findOne({ email: 'aarav@example.com' }).select('+passwordHash');
    expect(storedUser).not.toBeNull();
    expect(storedUser.passwordHash).not.toBe('StrongPassword123');
    expect(await bcrypt.compare('StrongPassword123', storedUser.passwordHash)).toBe(true);

    const decoded = jwt.verify(res.body.data.token, process.env.JWT_SECRET);
    expect(decoded.sub).toBe(storedUser._id.toString());
    expect(decoded.role).toBe('user');
  });

  it('rejects duplicate email case-insensitively with 409 Conflict', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Aarav Kumar',
      email: 'aarav@example.com',
      password: 'StrongPassword123',
    });

    const duplicateRes = await request(app).post('/api/auth/register').send({
      name: 'Another Aarav',
      email: 'AARAV@example.com',
      password: 'AnotherPassword123',
    });

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body.success).toBe(false);
    expect(duplicateRes.body.message).toMatch(/email/i);
  });

  it('forces role to user even when client attempts to register as admin', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky User',
      email: 'sneaky@example.com',
      password: 'StrongPassword123',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('user');

    const storedUser = await User.findOne({ email: 'sneaky@example.com' });
    expect(storedUser.role).toBe('user');
  });

  it('rejects invalid input (short password, invalid email, missing name) with 400 Bad Request', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '   ',
      email: 'not-an-email',
      password: 'short',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });
});
