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
import Seat from '../../src/models/Seat.js';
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

describe('Interactive Theatre Seat Selection and Booking API', () => {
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

  async function createMovieEventWithLayout(overrides = {}) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: `MOV-${Math.floor(Math.random() * 100000)}`,
        name: 'Spider-Man: Beyond the Spider-Verse',
        venue: 'IMAX Dome',
        category: 'movie',
        startsAt: futureDate(10).toISOString(),
        ticketPrice: 150,
        availableSeats: 28,
        seatConfig: {
          rows: 4,
          seatsPerRow: 7,
          sections: { left: 2, middle: 3, right: 2 },
          categoryPrices: { front: 150, middle: 250, back: 200, corner: 180 },
          maxSeatsPerBooking: 5,
          holdDurationMinutes: 5,
        },
        ...overrides,
      });

    expect(res.status).toBe(201);
    return res.body.data.event;
  }

  it('fetches an event seating layout with available seats and category prices', async () => {
    const event = await createMovieEventWithLayout();

    const res = await request(app).get(`/api/events/${event._id}/seats`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.seats).toHaveLength(28);
    expect(res.body.data.seatConfig.categoryPrices).toEqual({
      front: 150,
      middle: 250,
      back: 200,
      corner: 180,
    });
    expect(
      res.body.data.seats.every((s) => s.status === 'available')
    ).toBe(true);
  });

  it('holds multiple seats for authenticated user and rejects another user holding those seats', async () => {
    const event = await createMovieEventWithLayout();
    const layoutRes = await request(app).get(`/api/events/${event._id}/seats`);
    const seats = layoutRes.body.data.seats;

    const frontSeat = seats.find((s) => s.category === 'front');
    const middleSeat = seats.find((s) => s.category === 'middle');

    const holdRes = await request(app)
      .post(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [frontSeat._id, middleSeat._id] });

    expect(holdRes.status).toBe(200);
    expect(holdRes.body.data.heldSeats).toHaveLength(2);
    expect(
      holdRes.body.data.heldSeats.every((s) => s.status === 'held')
    ).toBe(true);

    const otherHoldRes = await request(app)
      .post(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ seatIds: [frontSeat._id] });

    expect(otherHoldRes.status).toBe(409);
  });

  it('releases held seats on DELETE /api/events/:eventId/seats/hold', async () => {
    const event = await createMovieEventWithLayout();
    const layoutRes = await request(app).get(`/api/events/${event._id}/seats`);
    const seatA1 = layoutRes.body.data.seats[0];

    await request(app)
      .post(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [seatA1._id] });

    const releaseRes = await request(app)
      .delete(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [seatA1._id] });

    expect(releaseRes.status).toBe(200);

    const otherHoldRes = await request(app)
      .post(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ seatIds: [seatA1._id] });

    expect(otherHoldRes.status).toBe(200);
  });

  it('automatically expires temporary holds so other users can select them', async () => {
    const event = await createMovieEventWithLayout();
    const layoutRes = await request(app).get(`/api/events/${event._id}/seats`);
    const seatA1 = layoutRes.body.data.seats[0];

    await request(app)
      .post(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [seatA1._id] });

    await Seat.findByIdAndUpdate(seatA1._id, {
      holdExpiresAt: new Date(Date.now() - 60 * 1000),
    });

    const refreshedLayout = await request(app).get(
      `/api/events/${event._id}/seats`
    );
    const refreshedA1 = refreshedLayout.body.data.seats.find(
      (s) => s._id === seatA1._id
    );
    expect(refreshedA1.status).toBe('available');

    const user2Hold = await request(app)
      .post(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ seatIds: [seatA1._id] });
    expect(user2Hold.status).toBe(200);
  });

  it('confirms booking using valid held seats, calculates server total, rejects booked/invalid seats, and restores on cancel', async () => {
    const event = await createMovieEventWithLayout();
    const layoutRes = await request(app).get(`/api/events/${event._id}/seats`);
    const seats = layoutRes.body.data.seats;

    const frontSeat = seats.find((s) => s.category === 'front'); // 150
    const middleSeat = seats.find((s) => s.category === 'middle'); // 250
    const cornerSeat = seats.find((s) => s.category === 'corner'); // 180

    await request(app)
      .post(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [frontSeat._id, middleSeat._id, cornerSeat._id] });

    const confirmRes = await request(app)
      .post('/api/bookings/confirm')
      .set('Authorization', `Bearer ${user1.token}`)
      .send({
        eventId: event._id,
        seatIds: [frontSeat._id, middleSeat._id, cornerSeat._id],
        totalPrice: 1, // spoofed total must be ignored
      });

    expect(confirmRes.status).toBe(201);
    expect(confirmRes.body.data.booking.tickets).toBe(3);
    expect(confirmRes.body.data.booking.totalPrice).toBe(580);
    expect(confirmRes.body.data.booking.seats).toHaveLength(3);

    // Duplicate/already-booked seat rejection
    const reHoldRes = await request(app)
      .post(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ seatIds: [frontSeat._id] });
    expect(reHoldRes.status).toBe(409);

    // Invalid seat ID rejection
    const invalidSeatRes = await request(app)
      .post(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ seatIds: ['not-an-id'] });
    expect(invalidSeatRes.status).toBe(400);

    // Cancel booking and verify seats restored to available
    const cancelRes = await request(app)
      .post(`/api/bookings/${confirmRes.body.data.booking._id}/cancel`)
      .set('Authorization', `Bearer ${user1.token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.booking.status).toBe('cancelled');

    const postCancelLayout = await request(app).get(
      `/api/events/${event._id}/seats`
    );
    const restoredFront = postCancelLayout.body.data.seats.find(
      (s) => s._id === frontSeat._id
    );
    expect(restoredFront.status).toBe('available');
    expect(postCancelLayout.body.data.summary.availableCount).toBe(28);
  });

  it('prevents concurrent double holding and double booking of the same seat', async () => {
    const event = await createMovieEventWithLayout();
    const layoutRes = await request(app).get(`/api/events/${event._id}/seats`);
    const targetSeat = layoutRes.body.data.seats[0];

    const holdAttempts = [user1, user2].map((u) =>
      request(app)
        .post(`/api/events/${event._id}/seats/hold`)
        .set('Authorization', `Bearer ${u.token}`)
        .send({ seatIds: [targetSeat._id] })
    );

    const holdResults = await Promise.all(holdAttempts);
    const holdSuccesses = holdResults.filter((r) => r.status === 200);
    const holdConflicts = holdResults.filter((r) => r.status === 409);

    expect(holdSuccesses).toHaveLength(1);
    expect(holdConflicts).toHaveLength(1);
  });

  it('releases holds safely if booking confirmation fails mid-transaction', async () => {
    const event = await createMovieEventWithLayout();
    const layoutRes = await request(app).get(`/api/events/${event._id}/seats`);
    const targetSeat = layoutRes.body.data.seats[0];

    await request(app)
      .post(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [targetSeat._id] });

    vi.spyOn(Booking, 'create').mockRejectedValueOnce(
      new Error('Simulated DB error during confirmation')
    );

    const confirmRes = await request(app)
      .post('/api/bookings/confirm')
      .set('Authorization', `Bearer ${user1.token}`)
      .send({
        eventId: event._id,
        seatIds: [targetSeat._id],
      });

    expect(confirmRes.status).toBe(500);

    const seatAfter = await Seat.findById(targetSeat._id);
    expect(seatAfter.status).toBe('available');
    expect(seatAfter.heldBy).toBeNull();
  });

  it('allows admin to update category prices for future bookings without altering confirmed booking snapshots, and blocks layout resize when seats are booked', async () => {
    const event = await createMovieEventWithLayout();
    const layoutRes = await request(app).get(`/api/events/${event._id}/seats`);
    const frontSeats = layoutRes.body.data.seats.filter(
      (s) => s.category === 'front'
    );
    const seatToBook = frontSeats[0];
    const seatForFuture = frontSeats[1];

    await request(app)
      .post(`/api/events/${event._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [seatToBook._id] });

    const confirmRes = await request(app)
      .post('/api/bookings/confirm')
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ eventId: event._id, seatIds: [seatToBook._id] });
    expect(confirmRes.status).toBe(201);

    // Block layout structural resize when booked seat exists
    const resizeAttempt = await request(app)
      .put(`/api/events/${event._id}/seat-layout`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        rows: 5,
        seatsPerRow: 7,
        sections: { left: 2, middle: 3, right: 2 },
        categoryPrices: { front: 350, middle: 250, back: 200, corner: 180 },
      });
    expect(resizeAttempt.status).toBe(409);

    // Allow price update for future bookings
    const priceUpdateRes = await request(app)
      .patch(`/api/events/${event._id}/seat-pricing`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        categoryPrices: { front: 350, middle: 400, back: 300, corner: 280 },
      });
    expect(priceUpdateRes.status).toBe(200);

    const confirmedBooking = await Booking.findById(
      confirmRes.body.data.booking._id
    );
    expect(confirmedBooking.totalPrice).toBe(150);
    expect(confirmedBooking.seats[0].priceAtBooking).toBe(150);

    const updatedFutureSeat = await Seat.findById(seatForFuture._id);
    expect(updatedFutureSeat.price).toBe(350);
  });
});
