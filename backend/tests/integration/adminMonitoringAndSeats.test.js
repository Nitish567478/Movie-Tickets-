import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import Event from '../../src/models/Event.js';
import Booking from '../../src/models/Booking.js';
import AuditLog from '../../src/models/AuditLog.js';
import {
  clearTestDb,
  connectTestDb,
  disconnectTestDb,
} from '../helpers/testDb.js';

async function createUserAndToken(role = 'user', name = 'User', emailPrefix = 'u') {
  const passwordHash = await bcrypt.hash('StrongPassword123', 10);
  const user = await User.create({
    name,
    email: `${emailPrefix}-${Date.now()}-${Math.random()}@example.com`,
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

describe('Admin Seat Management, Booking Monitoring & Analytics APIs', () => {
  let admin;
  let customer;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test_jwt_secret_for_vitest_only_123456';
    process.env.JWT_EXPIRES_IN = '1d';
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    admin = await createUserAndToken('admin', 'Admin Manager', 'admin');
    customer = await createUserAndToken('user', 'Priya Sharma', 'priya');
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  async function seedSampleShowtimeAndBooking() {
    const event = await Event.create({
      eventCode: 'TAM-2027-01',
      name: 'Vikram Legacy (Demo)',
      venue: 'Sathyam Cinemas',
      theatreLocation: 'Chennai',
      language: 'Tamil',
      genre: 'Action Thriller',
      category: 'movie',
      startsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      ticketPrice: 150,
      totalSeats: 28,
      availableSeats: 28,
    });

    const showtimesRes = await request(app)
      .get(`/api/events/${event._id}/showtimes`);
    const showtime = showtimesRes.body.data.showtimes[0];

    await request(app)
      .put(`/api/admin/showtimes/${showtime._id}/layout`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        rows: 4,
        seatsPerRow: 7,
        sections: { left: 2, middle: 3, right: 2 },
        premiumRows: ['D'],
        categoryPrices: {
          front: 150,
          middle: 250,
          back: 200,
          corner: 180,
          premium: 350,
        },
      });

    const layoutRes = await request(app).get(
      `/api/showtimes/${showtime._id}/seats`
    );
    const seats = layoutRes.body.data.seats;

    const frontSeat = seats.find((s) => s.category === 'front');
    const cornerSeat = seats.find((s) => s.category === 'corner');
    const middleSeat = seats.find((s) => s.category === 'middle');

    // Confirm 1 seat booking for customer
    await request(app)
      .post(`/api/showtimes/${showtime._id}/seats/hold`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ seatIds: [frontSeat._id] });

    const confirmRes = await request(app)
      .post('/api/bookings/confirm')
      .set('Authorization', `Bearer ${customer.token}`)
      .send({
        showtimeId: showtime._id,
        seatIds: [frontSeat._id],
        requestedQuantity: 1,
      });

    // Hold 1 middleSeat actively
    await request(app)
      .post(`/api/showtimes/${showtime._id}/seats/hold`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ seatIds: [middleSeat._id] });

    return {
      event,
      showtime,
      frontSeat,
      cornerSeat,
      middleSeat,
      booking: confirmRes.body.data.booking,
    };
  }

  it('rejects non-admin access across all admin seat, booking, and analytics routes', async () => {
    const routes = [
      ['get', '/api/admin/seats'],
      ['get', '/api/admin/bookings'],
      ['get', '/api/admin/analytics'],
      ['put', '/api/admin/seats/507f1f77bcf86cd799439011/block'],
      ['put', '/api/admin/seats/507f1f77bcf86cd799439011/unblock'],
    ];

    for (const [method, url] of routes) {
      const unauth = await request(app)[method](url);
      const userRes = await request(app)
        [method](url)
        .set('Authorization', `Bearer ${customer.token}`);

      expect(unauth.status).toBe(401);
      expect(userRes.status).toBe(403);
    }
  });

  it('blocks/unblocks available seats safely, rejects blocking booked seats, preserves snapshots on price change, and writes audit logs', async () => {
    const { showtime, frontSeat, cornerSeat, booking } =
      await seedSampleShowtimeAndBooking();

    // Cannot block booked seat
    const blockBookedRes = await request(app)
      .put(`/api/admin/seats/${frontSeat._id}/block`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(blockBookedRes.status).toBe(409);

    // Block available corner seat
    const blockRes = await request(app)
      .put(`/api/admin/seats/${cornerSeat._id}/block`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(blockRes.status).toBe(200);
    expect(blockRes.body.data.seat.status).toBe('blocked');

    // Unblock seat
    const unblockRes = await request(app)
      .put(`/api/admin/seats/${cornerSeat._id}/unblock`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(unblockRes.status).toBe(200);
    expect(unblockRes.body.data.seat.status).toBe('available');

    // Price update leaves confirmed booking snapshot untouched
    const priceRes = await request(app)
      .patch(`/api/admin/showtimes/${showtime._id}/pricing`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        categoryPrices: {
          front: 300,
          middle: 400,
          back: 350,
          corner: 280,
          premium: 500,
        },
      });
    expect(priceRes.status).toBe(200);

    const savedBooking = await Booking.findById(booking._id);
    expect(savedBooking.totalPrice).toBe(150);
    expect(savedBooking.seats[0].priceAtBooking).toBe(150);

    const logs = await AuditLog.find({});
    expect(logs.length).toBeGreaterThanOrEqual(3);
  });

  it('returns filtered admin bookings, active holds, seat overview, and real database analytics', async () => {
    const { event, showtime, cornerSeat, booking } =
      await seedSampleShowtimeAndBooking();

    await request(app)
      .put(`/api/admin/seats/${cornerSeat._id}/block`)
      .set('Authorization', `Bearer ${admin.token}`);

    const seatsAdminRes = await request(app)
      .get(`/api/admin/seats?showtimeId=${showtime._id}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(seatsAdminRes.status).toBe(200);
    expect(seatsAdminRes.body.data.summary).toMatchObject({
      totalSeats: 28,
      bookedCount: 1,
      heldCount: 1,
      blockedCount: 1,
      availableCount: 25,
    });

    const bookingsSearchRes = await request(app)
      .get(`/api/admin/bookings?search=${booking._id}&status=confirmed`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(bookingsSearchRes.status).toBe(200);
    expect(bookingsSearchRes.body.data.bookings).toHaveLength(1);
    expect(bookingsSearchRes.body.data.bookings[0].user.name).toBe(
      'Priya Sharma'
    );
    expect(bookingsSearchRes.body.data.activeHolds).toHaveLength(1);

    const analyticsRes = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.stats).toMatchObject({
      totalEvents: 1,
      totalMovies: 1,
      totalShowtimes: 1,
      totalTheatreSeats: 28,
      availableSeats: 25,
      bookedSeats: 1,
      heldSeats: 1,
      blockedSeats: 1,
      totalBookings: 1,
      confirmedBookings: 1,
      cancelledBookings: 0,
      totalTicketsSold: 1,
    });
    expect(analyticsRes.body.data.movieWiseBookings).toHaveLength(1);
    expect(analyticsRes.body.data.occupancyByShowtime).toHaveLength(1);
    expect(analyticsRes.body.data.dailyBookings.length).toBeGreaterThanOrEqual(1);
    expect(analyticsRes.body.data.statusDistribution).toBeTruthy();
  });
});
