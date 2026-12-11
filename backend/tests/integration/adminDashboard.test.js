import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import Event from '../../src/models/Event.js';
import {
  clearTestDb,
  connectTestDb,
  disconnectTestDb,
} from '../helpers/testDb.js';

async function createUserAndToken(role = 'user', name = 'User') {
  const passwordHash = await bcrypt.hash('StrongPassword123', 10);
  const user = await User.create({
    name,
    email: `${role}-${Date.now()}-${Math.random()}@example.com`,
    passwordHash,
    role,
  });

  const token = jwt.sign(
    { sub: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );

  return { user, token };
}

describe('GET /api/admin/dashboard integration tests', () => {
  let admin;
  let customer;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test_jwt_secret_for_vitest_only_123456';
    process.env.JWT_EXPIRES_IN = '1d';
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    admin = await createUserAndToken('admin', 'Admin User');
    customer = await createUserAndToken('user', 'Aarav Kumar');
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('rejects unauthenticated requests with 401 and non-admin users with 403', async () => {
    const unauthRes = await request(app).get('/api/admin/dashboard');
    const userRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${customer.token}`);

    expect(unauthRes.status).toBe(401);
    expect(userRes.status).toBe(403);
  });

  it('computes real database statistics, populated bookings, filtered events, and recent activity', async () => {
    const future1 = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const future2 = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const past = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    await Event.create({
      eventCode: 'PAST-EVT',
      name: 'Past Conference',
      venue: 'Old Hall',
      category: 'conference',
      startsAt: past,
      ticketPrice: 300,
      totalSeats: 50,
      availableSeats: 50,
    });

    const ev1Res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: 'CON-2027-01',
        name: 'Jazz Night',
        venue: 'Blue Arena',
        category: 'concert',
        startsAt: future1.toISOString(),
        ticketPrice: 500,
        availableSeats: 40,
      });
    const ev1 = ev1Res.body.data.event;

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: 'SPT-2027-01',
        name: 'City Marathon',
        venue: 'Central Park',
        category: 'sports',
        startsAt: future2.toISOString(),
        ticketPrice: 200,
        availableSeats: 60,
      });

    // Book 3 tickets (confirmed)
    await request(app)
      .post(`/api/events/${ev1._id}/book`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ tickets: 3 });

    // Book 2 tickets and cancel them
    const toCancelRes = await request(app)
      .post(`/api/events/${ev1._id}/book`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ tickets: 2 });
    await request(app)
      .post(`/api/bookings/${toCancelRes.body.data.booking._id}/cancel`)
      .set('Authorization', `Bearer ${customer.token}`);

    const dashRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${admin.token}`);

    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.stats).toEqual({
      totalEvents: 3,
      upcomingEvents: 2,
      totalBookings: 2,
      confirmedBookings: 1,
      cancelledBookings: 1,
      totalTicketsSold: 3,
      availableTickets: 97, // (40 - 3) + 60 = 97 upcoming available seats
      totalRevenue: 1500,
    });

    expect(dashRes.body.data.bookings).toHaveLength(2);
    expect(dashRes.body.data.bookings[0].user).toMatchObject({
      name: 'Aarav Kumar',
      email: customer.user.email,
    });
    expect(dashRes.body.data.bookings[0].event.eventCode).toBe('CON-2027-01');
    expect(dashRes.body.data.recentActivity.length).toBeGreaterThanOrEqual(4);

    // Search/filter inside admin dashboard
    const filteredRes = await request(app)
      .get('/api/admin/dashboard?search=Marathon&category=sports')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data.events).toHaveLength(1);
    expect(filteredRes.body.data.events[0].eventCode).toBe('SPT-2027-01');
  });
});
