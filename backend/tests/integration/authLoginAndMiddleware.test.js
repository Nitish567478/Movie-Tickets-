import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import authenticate from '../../src/middleware/authenticate.js';
import authorizeAdmin from '../../src/middleware/authorizeAdmin.js';
import errorHandler from '../../src/middleware/errorHandler.js';
import {
  clearTestDb,
  connectTestDb,
  disconnectTestDb,
} from '../helpers/testDb.js';

function createProtectedTestApp() {
  const testApp = express();
  testApp.use(express.json());
  testApp.get('/protected', authenticate, (req, res) => {
    res.status(200).json({ success: true, data: { user: req.user } });
  });
  testApp.get('/admin-only', authenticate, authorizeAdmin, (req, res) => {
    res.status(200).json({ success: true, data: { ok: true } });
  });
  testApp.use(errorHandler);
  return testApp;
}

describe('Login and auth middleware', () => {
  const protectedApp = createProtectedTestApp();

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

  describe('POST /api/auth/login', () => {
    it('returns JWT and safe user object for valid credentials', async () => {
      const passwordHash = await bcrypt.hash('StrongPassword123', 10);
      const user = await User.create({
        name: 'Aarav Kumar',
        email: 'aarav@example.com',
        passwordHash,
        role: 'user',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: '  AARAV@example.com ',
        password: 'StrongPassword123',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.user).toEqual({
        id: user._id.toString(),
        name: 'Aarav Kumar',
        email: 'aarav@example.com',
        role: 'user',
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();

      const decoded = jwt.verify(res.body.data.token, process.env.JWT_SECRET);
      expect(decoded.sub).toBe(user._id.toString());
      expect(decoded.role).toBe('user');
    });

    it('returns 401 with generic message for wrong password or unknown email', async () => {
      const passwordHash = await bcrypt.hash('StrongPassword123', 10);
      await User.create({
        name: 'Aarav Kumar',
        email: 'aarav@example.com',
        passwordHash,
        role: 'user',
      });

      const wrongPassRes = await request(app).post('/api/auth/login').send({
        email: 'aarav@example.com',
        password: 'WrongPassword!',
      });
      const unknownEmailRes = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'StrongPassword123',
      });

      expect(wrongPassRes.status).toBe(401);
      expect(unknownEmailRes.status).toBe(401);
      expect(wrongPassRes.body.message).toBe(unknownEmailRes.body.message);
    });
  });

  describe('authenticate and authorizeAdmin middleware', () => {
    it('rejects requests without Bearer token with 401', async () => {
      const missingRes = await request(protectedApp).get('/protected');
      const malformedRes = await request(protectedApp)
        .get('/protected')
        .set('Authorization', 'Basic abc123');

      expect(missingRes.status).toBe(401);
      expect(malformedRes.status).toBe(401);
    });

    it('rejects invalid or expired JWT with 401', async () => {
      const invalidRes = await request(protectedApp)
        .get('/protected')
        .set('Authorization', 'Bearer invalid.jwt.token');

      const expiredToken = jwt.sign(
        { sub: '507f1f77bcf86cd799439011', role: 'user' },
        process.env.JWT_SECRET,
        { expiresIn: -10 }
      );
      const expiredRes = await request(protectedApp)
        .get('/protected')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(invalidRes.status).toBe(401);
      expect(expiredRes.status).toBe(401);
    });

    it('rejects valid JWT if user no longer exists in MongoDB', async () => {
      const passwordHash = await bcrypt.hash('StrongPassword123', 10);
      const user = await User.create({
        name: 'Deleted User',
        email: 'deleted@example.com',
        passwordHash,
        role: 'user',
      });

      const token = jwt.sign(
        { sub: user._id.toString(), role: 'user' },
        process.env.JWT_SECRET,
        { expiresIn: '1d' }
      );

      await User.deleteOne({ _id: user._id });

      const res = await request(protectedApp)
        .get('/protected')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(401);
    });

    it('enforces admin role on admin-only routes with 403 for normal users and 200 for admins', async () => {
      const passwordHash = await bcrypt.hash('StrongPassword123', 10);
      const normalUser = await User.create({
        name: 'Normal User',
        email: 'user@example.com',
        passwordHash,
        role: 'user',
      });
      const adminUser = await User.create({
        name: 'Admin User',
        email: 'admin@example.com',
        passwordHash,
        role: 'admin',
      });

      const userToken = jwt.sign(
        { sub: normalUser._id.toString(), role: 'user' },
        process.env.JWT_SECRET,
        { expiresIn: '1d' }
      );
      const adminToken = jwt.sign(
        { sub: adminUser._id.toString(), role: 'admin' },
        process.env.JWT_SECRET,
        { expiresIn: '1d' }
      );

      const userRes = await request(protectedApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${userToken}`);
      const adminRes = await request(protectedApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(userRes.status).toBe(403);
      expect(adminRes.status).toBe(200);
    });

    it('returns authenticated user profile on GET /api/auth/me and rejects unauthenticated requests', async () => {
      const unauthRes = await request(app).get('/api/auth/me');
      expect(unauthRes.status).toBe(401);

      const passwordHash = await bcrypt.hash('StrongPassword123', 10);
      const user = await User.create({
        name: 'Session User',
        email: 'session@example.com',
        passwordHash,
        role: 'user',
      });
      const token = jwt.sign(
        { sub: user._id.toString(), role: 'user' },
        process.env.JWT_SECRET,
        { expiresIn: '1d' }
      );

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.data.user).toEqual({
        id: user._id.toString(),
        name: 'Session User',
        email: 'session@example.com',
        role: 'user',
      });
    });
  });
});
