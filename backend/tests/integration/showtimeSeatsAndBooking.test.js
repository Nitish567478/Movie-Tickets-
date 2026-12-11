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
import Showtime from '../../src/models/Showtime.js';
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

describe('Showtime Seat Allocation, Holds, Pricing & Concurrency API', () => {
  let user1;
  let user2;
  let user3;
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
    user3 = await createUserAndToken('user', 'user3');
    admin = await createUserAndToken('admin', 'admin');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  async function setupEventAndShowtime(seatConfigOverrides = {}) {
    const event = await Event.create({
      eventCode: `IND-${Math.floor(Math.random() * 100000)}`,
      name: 'Kalki 2898 AD (Demo)',
      description: 'Sci-fi spectacle screening',
      venue: 'PVR Luxe IMAX',
      theatreLocation: 'Bengaluru',
      language: 'Hindi',
      genre: 'Sci-Fi Action',
      category: 'movie',
      startsAt: futureDate(7),
      ticketPrice: 150,
      totalSeats: 28,
      availableSeats: 28,
      convenienceFee: 0,
    });

    const seatConfig = {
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
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
      ...seatConfigOverrides,
    };

    const showtimesRes = await request(app)
      .get(`/api/events/${event._id}/showtimes`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(showtimesRes.status).toBe(200);
    const showtime = showtimesRes.body.data.showtimes[0];

    await request(app)
      .put(`/api/admin/showtimes/${showtime._id}/layout`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send(seatConfig);

    const layoutRes = await request(app).get(
      `/api/showtimes/${showtime._id}/seats`
    );
    expect(layoutRes.status).toBe(200);

    return {
      event,
      showtime: layoutRes.body.data.showtime,
      seats: layoutRes.body.data.seats,
    };
  }

  it('fetches theatre seating layout and current seat availability', async () => {
    const { showtime, seats } = await setupEventAndShowtime();

    expect(seats).toHaveLength(28);
    expect(showtime.totalSeats).toBe(28);
    expect(showtime.availableSeats).toBe(28);
    expect(seats.some((s) => s.category === 'premium' && s.price === 350)).toBe(
      true
    );
  });

  it('holds seats temporarily, rejects other users, releases holds, and expires old holds', async () => {
    const { showtime, seats } = await setupEventAndShowtime();
    const s1 = seats[0];
    const s2 = seats[1];

    const holdRes = await request(app)
      .post(`/api/showtimes/${showtime._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [s1._id, s2._id] });

    expect(holdRes.status).toBe(200);
    expect(holdRes.body.data.heldSeats).toHaveLength(2);

    // Other user rejected
    const otherHold = await request(app)
      .post(`/api/showtimes/${showtime._id}/seats/hold`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ seatIds: [s1._id] });
    expect(otherHold.status).toBe(409);

    // Release s2
    const releaseRes = await request(app)
      .delete(`/api/showtimes/${showtime._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [s2._id] });
    expect(releaseRes.status).toBe(200);

    // Expire s1 manually
    await Seat.findByIdAndUpdate(s1._id, {
      holdExpiresAt: new Date(Date.now() - 60000),
    });

    // Now user2 can hold both s1 and s2
    const user2Hold = await request(app)
      .post(`/api/showtimes/${showtime._id}/seats/hold`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ seatIds: [s1._id, s2._id] });
    expect(user2Hold.status).toBe(200);
  });

  it('validates requested ticket quantity, confirms booking, calculates server prices, rejects invalid/booked/blocked seats, and restores on cancel', async () => {
    const { event, showtime, seats } = await setupEventAndShowtime();
    const frontSeat = seats.find((s) => s.category === 'front'); // 150
    const middleSeat = seats.find((s) => s.category === 'middle'); // 250
    const blockedSeat = seats.find((s) => s.category === 'corner');

    // Admin blocks blockedSeat
    const blockRes = await request(app)
      .put(`/api/admin/seats/${blockedSeat._id}/block`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(blockRes.status).toBe(200);

    // User cannot hold blocked seat
    const holdBlocked = await request(app)
      .post(`/api/showtimes/${showtime._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [blockedSeat._id] });
    expect(holdBlocked.status).toBe(409);

    // Invalid seat ID rejected
    const invalidRes = await request(app)
      .post(`/api/showtimes/${showtime._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: ['bad-id'] });
    expect(invalidRes.status).toBe(400);

    // Hold 2 seats
    await request(app)
      .post(`/api/showtimes/${showtime._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [frontSeat._id, middleSeat._id] });

    // Mismatched requestedQuantity (e.g. expects 3, selected 2) rejected
    const mismatchRes = await request(app)
      .post('/api/bookings/confirm')
      .set('Authorization', `Bearer ${user1.token}`)
      .send({
        showtimeId: showtime._id,
        seatIds: [frontSeat._id, middleSeat._id],
        requestedQuantity: 3,
      });
    expect(mismatchRes.status).toBe(400);

    // Confirm with exact quantity 2 and spoofed price
    const confirmRes = await request(app)
      .post('/api/bookings/confirm')
      .set('Authorization', `Bearer ${user1.token}`)
      .send({
        showtimeId: showtime._id,
        seatIds: [frontSeat._id, middleSeat._id],
        requestedQuantity: 2,
        totalPrice: 1,
      });

    expect(confirmRes.status).toBe(201);
    expect(confirmRes.body.data.booking.tickets).toBe(2);
    expect(confirmRes.body.data.booking.totalPrice).toBe(400);
    expect(confirmRes.body.data.booking.seats).toHaveLength(2);

    // Duplicate booking of already booked seat rejected
    const dupHold = await request(app)
      .post(`/api/showtimes/${showtime._id}/seats/hold`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ seatIds: [frontSeat._id] });
    expect(dupHold.status).toBe(409);

    // Another user cannot cancel user1's booking
    const otherCancel = await request(app)
      .post(`/api/bookings/${confirmRes.body.data.booking._id}/cancel`)
      .set('Authorization', `Bearer ${user2.token}`);
    expect(otherCancel.status).toBe(403);

    // Owner cancels and seats restore
    const cancelRes = await request(app)
      .post(`/api/bookings/${confirmRes.body.data.booking._id}/cancel`)
      .set('Authorization', `Bearer ${user1.token}`);
    expect(cancelRes.status).toBe(200);

    const freshFront = await Seat.findById(frontSeat._id);
    expect(freshFront.status).toBe('available');
    const freshEvent = await Event.findById(event._id);
    expect(freshEvent.availableSeats).toBe(27); // 28 total minus 1 still blocked
  });

  it('prevents concurrent overselling when only 2 seats remain and three users request simultaneously', async () => {
    const { showtime, seats } = await setupEventAndShowtime();
    // Book 26 seats as admin/user3 so only 2 available seats remain
    const toBook = seats.slice(0, 26).map((s) => s._id);
    await Seat.updateMany(
      { _id: { $in: toBook } },
      { $set: { status: 'booked' } }
    );
    await Showtime.findByIdAndUpdate(showtime._id, { availableSeats: 2 });

    const remaining = seats.slice(26); // exactly 2 seats left
    expect(remaining).toHaveLength(2);

    // User A requests 2 seats, User B requests 1 seat, User C requests 2 seats concurrently
    const [resA, resB, resC] = await Promise.all([
      request(app)
        .post(`/api/showtimes/${showtime._id}/seats/hold`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ seatIds: [remaining[0]._id, remaining[1]._id] }),
      request(app)
        .post(`/api/showtimes/${showtime._id}/seats/hold`)
        .set('Authorization', `Bearer ${user2.token}`)
        .send({ seatIds: [remaining[0]._id] }),
      request(app)
        .post(`/api/showtimes/${showtime._id}/seats/hold`)
        .set('Authorization', `Bearer ${user3.token}`)
        .send({ seatIds: [remaining[0]._id, remaining[1]._id] }),
    ]);

    const successes = [resA, resB, resC].filter((r) => r.status === 200);
    const conflicts = [resA, resB, resC].filter((r) => r.status === 409);

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(2);

    const freshShowtime = await Showtime.findById(showtime._id);
    expect(freshShowtime.availableSeats).toBeGreaterThanOrEqual(0);
  });

  it('releases holds safely when booking confirmation fails mid-transaction', async () => {
    const { showtime, seats } = await setupEventAndShowtime();
    const s1 = seats[0];

    await request(app)
      .post(`/api/showtimes/${showtime._id}/seats/hold`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ seatIds: [s1._id] });

    vi.spyOn(Booking, 'create').mockRejectedValueOnce(
      new Error('Simulated DB write failure')
    );

    const confirmRes = await request(app)
      .post('/api/bookings/confirm')
      .set('Authorization', `Bearer ${user1.token}`)
      .send({
        showtimeId: showtime._id,
        seatIds: [s1._id],
        requestedQuantity: 1,
      });

    expect(confirmRes.status).toBe(500);
    const seatAfter = await Seat.findById(s1._id);
    expect(seatAfter.status).toBe('available');
    expect(seatAfter.heldBy).toBeNull();
  });
});
