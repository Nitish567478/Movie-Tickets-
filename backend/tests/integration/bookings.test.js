import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import Event from '../../src/models/Event.js';
import Booking from '../../src/models/Booking.js';
import {
  clearTestDb,
  connectTestDb,
  disconnectTestDb,
} from '../helpers/testDb.js';

async function createUserAndToken(role = 'user', label = 'user') {
  const passwordHash = await bcrypt.hash('StrongPassword123', 10);
  const user = await User.create({
    name: `${label} Account`,
    email: `${label}-${Date.now()}-${Math.random()}@example.com`,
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

function futureDate(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function pastDate(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

describe('Bookings API integration tests', () => {
  let user1;
  let user2;
  let admin;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test_jwt_secret_for_vitest_only_123456';
    process.env.JWT_EXPIRES_IN = '1d';
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    user1 = await createUserAndToken('user', 'user1');
    user2 = await createUserAndToken('user', 'user2');
    admin = await createUserAndToken('admin', 'admin');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements seats atomically, snapshots price, and ignores spoofed totals', async () => {
      const event = await Event.create({
        eventCode: 'BOOK-001',
        name: 'Jazz Evening',
        venue: 'Blue Note Hall',
        category: 'concert',
        startsAt: futureDate(5),
        ticketPrice: 500,
        availableSeats: 10,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({
          tickets: 2,
          totalPrice: 1,
          user: user2.user._id.toString(),
          status: 'cancelled',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.booking.tickets).toBe(2);
      expect(res.body.data.booking.ticketPriceAtBooking).toBe(500);
      expect(res.body.data.booking.totalPrice).toBe(1000);
      expect(res.body.data.booking.status).toBe('confirmed');
      expect(res.body.data.booking.user).toBe(user1.user._id.toString());
      expect(res.body.data.availableSeats).toBe(8);

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.availableSeats).toBe(8);
    });

    it('keeps original booking total unchanged when event price is updated later', async () => {
      const event = await Event.create({
        eventCode: 'PRICE-001',
        name: 'Price Change Show',
        venue: 'Hall',
        category: 'theatre',
        startsAt: futureDate(6),
        ticketPrice: 300,
        availableSeats: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 2 });

      expect(bookRes.status).toBe(201);
      const bookingId = bookRes.body.data.booking._id;

      await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ ticketPrice: 999 });

      const storedBooking = await Booking.findById(bookingId);
      expect(storedBooking.ticketPriceAtBooking).toBe(300);
      expect(storedBooking.totalPrice).toBe(600);
    });

    it('rejects booking more seats than available without modifying seats', async () => {
      const event = await Event.create({
        eventCode: 'CAP-001',
        name: 'Limited Show',
        venue: 'Studio',
        category: 'concert',
        startsAt: futureDate(4),
        ticketPrice: 400,
        availableSeats: 10,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 11 });

      expect(res.status).toBe(409);
      const freshEvent = await Event.findById(event._id);
      expect(freshEvent.availableSeats).toBe(10);
      expect(await Booking.countDocuments()).toBe(0);
    });

    it('rejects 0, negative, fractional, and non-numeric ticket counts', async () => {
      const event = await Event.create({
        eventCode: 'VAL-001',
        name: 'Validation Show',
        venue: 'Hall',
        category: 'sports',
        startsAt: futureDate(4),
        ticketPrice: 100,
        availableSeats: 10,
      });

      for (const badTickets of [0, -1, 1.5, 'two', '2']) {
        const res = await request(app)
          .post(`/api/events/${event._id}/book`)
          .set('Authorization', `Bearer ${user1.token}`)
          .send({ tickets: badTickets });

        expect(res.status).toBe(400);
      }

      const freshEvent = await Event.findById(event._id);
      expect(freshEvent.availableSeats).toBe(10);
    });

    it('rejects booking past/started events and non-existent events', async () => {
      const pastEvent = await Event.create({
        eventCode: 'PAST-BOOK',
        name: 'Started Event',
        venue: 'Hall',
        category: 'conference',
        startsAt: pastDate(1),
        ticketPrice: 100,
        availableSeats: 20,
      });

      const pastRes = await request(app)
        .post(`/api/events/${pastEvent._id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 1 });

      const missingRes = await request(app)
        .post('/api/events/507f1f77bcf86cd799439011/book')
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 1 });

      expect(pastRes.status).toBe(409);
      expect(missingRes.status).toBe(404);
    });

    it('prevents overselling under concurrent booking requests for final seats', async () => {
      const event = await Event.create({
        eventCode: 'CONC-001',
        name: 'Hot Ticket Concert',
        venue: 'Main Arena',
        category: 'concert',
        startsAt: futureDate(7),
        ticketPrice: 500,
        availableSeats: 3,
      });

      const attempts = Array.from({ length: 6 }, () =>
        request(app)
          .post(`/api/events/${event._id}/book`)
          .set('Authorization', `Bearer ${user1.token}`)
          .send({ tickets: 1 })
      );

      const results = await Promise.all(attempts);
      const successes = results.filter((r) => r.status === 201);
      const conflicts = results.filter((r) => r.status === 409);

      expect(successes).toHaveLength(3);
      expect(conflicts).toHaveLength(3);

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.availableSeats).toBe(0);
      expect(await Booking.countDocuments({ event: event._id })).toBe(3);
    });

    it('rolls back seat decrement when booking creation fails mid-transaction', async () => {
      const event = await Event.create({
        eventCode: 'ROLLBACK-1',
        name: 'Rollback Event',
        venue: 'Hall',
        category: 'concert',
        startsAt: futureDate(5),
        ticketPrice: 250,
        availableSeats: 10,
      });

      vi.spyOn(Booking, 'create').mockRejectedValueOnce(
        new Error('Simulated DB write failure')
      );

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 4 });

      expect(res.status).toBe(500);

      const unchangedEvent = await Event.findById(event._id);
      expect(unchangedEvent.availableSeats).toBe(10);
      expect(await Booking.countDocuments({ event: event._id })).toBe(0);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the authenticated user bookings sorted newest first with event details', async () => {
      const ev1 = await Event.create({
        eventCode: 'MY-1',
        name: 'First Show',
        venue: 'Venue A',
        category: 'concert',
        startsAt: futureDate(5),
        ticketPrice: 100,
        availableSeats: 20,
      });
      const ev2 = await Event.create({
        eventCode: 'MY-2',
        name: 'Second Show',
        venue: 'Venue B',
        category: 'theatre',
        startsAt: futureDate(10),
        ticketPrice: 200,
        availableSeats: 20,
      });

      await request(app)
        .post(`/api/events/${ev1._id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 1 });
      await request(app)
        .post(`/api/events/${ev2._id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 2 });
      await request(app)
        .post(`/api/events/${ev1._id}/book`)
        .set('Authorization', `Bearer ${user2.token}`)
        .send({ tickets: 3 });

      const res = await request(app)
        .get(`/api/bookings/me?userId=${user2.user._id}`)
        .set('Authorization', `Bearer ${user1.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.bookings).toHaveLength(2);
      expect(res.body.data.bookings[0].event.eventCode).toBe('MY-2');
      expect(res.body.data.bookings[1].event.eventCode).toBe('MY-1');
      expect(
        res.body.data.bookings.every(
          (b) => b.user === user1.user._id.toString()
        )
      ).toBe(true);
    });
  });

  describe('POST /api/bookings/:id/cancel and event deletion protection', () => {
    it('allows booking owner to cancel before event starts and restores seats once', async () => {
      const event = await Event.create({
        eventCode: 'CAN-001',
        name: 'Cancellable Concert',
        venue: 'Arena',
        category: 'concert',
        startsAt: futureDate(5),
        ticketPrice: 300,
        availableSeats: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.data.booking._id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1.token}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.booking.status).toBe('cancelled');
      expect(cancelRes.body.data.booking.cancelledAt).toBeTruthy();

      const afterFirstCancel = await Event.findById(event._id);
      expect(afterFirstCancel.availableSeats).toBe(10);

      const secondCancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1.token}`);

      expect(secondCancelRes.status).toBe(409);

      const afterSecondCancel = await Event.findById(event._id);
      expect(afterSecondCancel.availableSeats).toBe(10);
    });

    it('forbids cancelling another user booking with 403 and leaves seats unchanged', async () => {
      const event = await Event.create({
        eventCode: 'OWN-001',
        name: 'Ownership Concert',
        venue: 'Arena',
        category: 'concert',
        startsAt: futureDate(5),
        ticketPrice: 200,
        availableSeats: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.data.booking._id;

      const otherCancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user2.token}`);

      expect(otherCancelRes.status).toBe(403);

      const booking = await Booking.findById(bookingId);
      const freshEvent = await Event.findById(event._id);
      expect(booking.status).toBe('confirmed');
      expect(freshEvent.availableSeats).toBe(8);
    });

    it('rejects cancellation after the event has started', async () => {
      const event = await Event.create({
        eventCode: 'START-001',
        name: 'About To Start',
        venue: 'Arena',
        category: 'concert',
        startsAt: futureDate(5),
        ticketPrice: 200,
        availableSeats: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.data.booking._id;

      await Event.findByIdAndUpdate(event._id, { startsAt: pastDate(1) });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1.token}`);

      expect(cancelRes.status).toBe(409);

      const freshEvent = await Event.findById(event._id);
      expect(freshEvent.availableSeats).toBe(8);
    });

    it('prevents admin from deleting an event that has confirmed bookings', async () => {
      const event = await Event.create({
        eventCode: 'NODELETE-1',
        name: 'Booked Event',
        venue: 'Arena',
        category: 'conference',
        startsAt: futureDate(8),
        ticketPrice: 500,
        availableSeats: 20,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 1 });

      const deleteAttempt = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(deleteAttempt.status).toBe(409);
      expect(await Event.findById(event._id)).not.toBeNull();

      await request(app)
        .post(`/api/bookings/${bookRes.body.data.booking._id}/cancel`)
        .set('Authorization', `Bearer ${user1.token}`);

      const deleteAfterCancel = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(deleteAfterCancel.status).toBe(200);
    });
  });
});
