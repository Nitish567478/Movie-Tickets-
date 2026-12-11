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

async function createUserAndToken(role = 'user') {
  const passwordHash = await bcrypt.hash('StrongPassword123', 10);
  const user = await User.create({
    name: role === 'admin' ? 'Admin User' : 'Regular User',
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

function futureIso(daysFromNow) {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo) {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Events API integration tests', () => {
  let adminToken;
  let userToken;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test_jwt_secret_for_vitest_only_123456';
    process.env.JWT_EXPIRES_IN = '1d';
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    adminToken = (await createUserAndToken('admin')).token;
    userToken = (await createUserAndToken('user')).token;
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  describe('POST /api/events', () => {
    const validPayload = () => ({
      eventCode: 'music-2027-001',
      name: 'Summer Music Festival',
      venue: 'City Arena',
      category: 'concert',
      startsAt: futureIso(10),
      ticketPrice: 750,
      availableSeats: 200,
    });

    it('allows admin to create an event and normalizes eventCode', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload());

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.event.eventCode).toBe('MUSIC-2027-001');
      expect(res.body.data.event.totalSeats).toBe(200);
      expect(res.body.data.event.availableSeats).toBe(200);
    });

    it('allows admin to create a movie event with poster imageUrl and filter by movie category', async () => {
      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validPayload(),
          eventCode: 'MOV-2027-001',
          name: 'Spider-Man: Beyond the Spider-Verse',
          category: 'movie',
          imageUrl: '/posters/spider-verse.png',
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data.event.category).toBe('movie');
      expect(createRes.body.data.event.imageUrl).toBe('/posters/spider-verse.png');

      const searchRes = await request(app)
        .get('/api/events/search')
        .query({ category: 'movie' });

      expect(searchRes.status).toBe(200);
      expect(searchRes.body.data.events).toHaveLength(1);
      expect(searchRes.body.data.events[0].imageUrl).toBe('/posters/spider-verse.png');
    });

    it('rejects unauthenticated requests with 401 and non-admin users with 403', async () => {
      const unauthRes = await request(app).post('/api/events').send(validPayload());
      const userRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validPayload());

      expect(unauthRes.status).toBe(401);
      expect(userRes.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409 Conflict', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload());

      const dupRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload(), eventCode: 'MUSIC-2027-001' });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.success).toBe(false);
    });

    it('rejects invalid payload (negative price, fractional seats, missing fields) with 400', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-1',
          name: '',
          ticketPrice: -50,
          availableSeats: 5.5,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/events and GET /api/events/:id', () => {
    it('lists only upcoming events sorted by startsAt ascending with pagination', async () => {
      await Event.create([
        {
          eventCode: 'PAST-001',
          name: 'Past Event',
          venue: 'Old Hall',
          category: 'concert',
          startsAt: new Date(pastIso(2)),
          ticketPrice: 200,
          totalSeats: 50,
          availableSeats: 50,
        },
        {
          eventCode: 'FUT-002',
          name: 'Later Event',
          venue: 'Arena B',
          category: 'sports',
          startsAt: new Date(futureIso(20)),
          ticketPrice: 400,
          totalSeats: 100,
          availableSeats: 100,
        },
        {
          eventCode: 'FUT-001',
          name: 'Sooner Event',
          venue: 'Arena A',
          category: 'concert',
          startsAt: new Date(futureIso(5)),
          ticketPrice: 300,
          totalSeats: 80,
          availableSeats: 80,
        },
      ]);

      const res = await request(app).get('/api/events?page=1&limit=1');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.events).toHaveLength(1);
      expect(res.body.data.events[0].eventCode).toBe('FUT-001');
      expect(res.body.data.pagination).toEqual({
        page: 1,
        limit: 1,
        total: 2,
        totalPages: 2,
      });
    });

    it('returns 400 for invalid MongoDB ID and 404 for missing event', async () => {
      const invalidRes = await request(app).get('/api/events/not-a-valid-id');
      const missingRes = await request(app).get(
        '/api/events/507f1f77bcf86cd799439011'
      );

      expect(invalidRes.status).toBe(400);
      expect(missingRes.status).toBe(404);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await Event.create([
        {
          eventCode: 'SEARCH-1',
          name: 'Rock Night Live (2027)',
          venue: 'Grand Stadium',
          category: 'concert',
          startsAt: new Date(futureIso(5)),
          ticketPrice: 500,
          availableSeats: 100,
        },
        {
          eventCode: 'SEARCH-2',
          name: 'Tech Conf AI',
          venue: 'Convention Center',
          category: 'conference',
          startsAt: new Date(futureIso(15)),
          ticketPrice: 1200,
          availableSeats: 300,
        },
        {
          eventCode: 'SEARCH-3',
          name: 'Rock Acoustic',
          venue: 'Grand Theatre',
          category: 'concert',
          startsAt: new Date(futureIso(25)),
          ticketPrice: 250,
          availableSeats: 50,
        },
        {
          eventCode: 'SEARCH-PAST',
          name: 'Rock Past Show',
          venue: 'Grand Stadium',
          category: 'concert',
          startsAt: new Date(pastIso(1)),
          ticketPrice: 500,
          availableSeats: 50,
        },
      ]);
    });

    it('combines name, venue, category, date range, and price range with AND semantics', async () => {
      const res = await request(app).get('/api/events/search').query({
        name: 'rock',
        venue: 'grand',
        category: 'concert',
        minPrice: 300,
        maxPrice: 600,
        fromDate: futureIso(1),
        toDate: futureIso(10),
      });

      expect(res.status).toBe(200);
      expect(res.body.data.events).toHaveLength(1);
      expect(res.body.data.events[0].eventCode).toBe('SEARCH-1');
    });

    it('handles regex metacharacters safely in name/venue search', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ name: '(2027)' });

      expect(res.status).toBe(200);
      expect(res.body.data.events).toHaveLength(1);
      expect(res.body.data.events[0].eventCode).toBe('SEARCH-1');
    });

    it('rejects minPrice > maxPrice and fromDate > toDate with 400', async () => {
      const badPrice = await request(app)
        .get('/api/events/search')
        .query({ minPrice: 1000, maxPrice: 200 });
      const badDates = await request(app)
        .get('/api/events/search')
        .query({ fromDate: futureIso(20), toDate: futureIso(5) });

      expect(badPrice.status).toBe(400);
      expect(badDates.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id, POST /api/events/:id/add-seats, and DELETE /api/events/:id', () => {
    it('updates event details and rejects duplicate eventCode on update', async () => {
      const ev1 = await Event.create({
        eventCode: 'EVT-1',
        name: 'Event One',
        venue: 'Hall A',
        category: 'theatre',
        startsAt: new Date(futureIso(5)),
        ticketPrice: 300,
        availableSeats: 50,
      });
      await Event.create({
        eventCode: 'EVT-2',
        name: 'Event Two',
        venue: 'Hall B',
        category: 'theatre',
        startsAt: new Date(futureIso(6)),
        ticketPrice: 400,
        availableSeats: 60,
      });

      const userUpdateRes = await request(app)
        .put(`/api/events/${ev1._id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Blocked Update' });
      expect(userUpdateRes.status).toBe(403);

      const updateRes = await request(app)
        .put(`/api/events/${ev1._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Event One Updated', ticketPrice: 350 });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.event.name).toBe('Event One Updated');
      expect(updateRes.body.data.event.ticketPrice).toBe(350);

      const dupRes = await request(app)
        .put(`/api/events/${ev1._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'evt-2' });

      expect(dupRes.status).toBe(409);
    });

    it('adds seats as admin and rejects invalid seat amounts or non-admin users', async () => {
      const ev = await Event.create({
        eventCode: 'SEAT-1',
        name: 'Seat Event',
        venue: 'Hall',
        category: 'sports',
        startsAt: new Date(futureIso(8)),
        ticketPrice: 150,
        totalSeats: 40,
        availableSeats: 40,
      });

      const userRes = await request(app)
        .post(`/api/events/${ev._id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });
      expect(userRes.status).toBe(403);

      const badSeatsRes = await request(app)
        .post(`/api/events/${ev._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(badSeatsRes.status).toBe(400);

      const okRes = await request(app)
        .post(`/api/events/${ev._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 });
      expect(okRes.status).toBe(200);
      expect(okRes.body.data.event.availableSeats).toBe(65);
      expect(okRes.body.data.event.totalSeats).toBe(65);
    });

    it('deletes event with no confirmed bookings as admin and forbids normal user', async () => {
      const ev = await Event.create({
        eventCode: 'DEL-1',
        name: 'Deletable Event',
        venue: 'Hall',
        category: 'other',
        startsAt: new Date(futureIso(9)),
        ticketPrice: 100,
        availableSeats: 20,
      });

      const userRes = await request(app)
        .delete(`/api/events/${ev._id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userRes.status).toBe(403);

      const adminRes = await request(app)
        .delete(`/api/events/${ev._id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);

      const found = await Event.findById(ev._id);
      expect(found).toBeNull();
    });
  });
});
