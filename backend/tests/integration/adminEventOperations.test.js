import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import { unlink } from 'node:fs/promises';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import Event from '../../src/models/Event.js';
import {
  clearTestDb,
  connectTestDb,
  disconnectTestDb,
} from '../helpers/testDb.js';

async function createUserAndToken(role, email) {
  const user = await User.create({
    name: role === 'admin' ? 'Event Admin' : 'Customer',
    email,
    passwordHash: await bcrypt.hash('StrongPassword123', 10),
    role,
  });
  const token = jwt.sign(
    { sub: user._id.toString(), role },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );
  return { user, token };
}

describe('Admin event publishing and poster uploads', () => {
  let admin;
  let customer;
  let uploadedFile;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test_jwt_secret_for_admin_event_operations';
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    admin = await createUserAndToken('admin', 'event-admin@example.com');
    customer = await createUserAndToken('user', 'event-customer@example.com');
  });

  afterAll(async () => {
    if (uploadedFile) {
      try {
        await unlink(uploadedFile);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    await disconnectTestDb();
  });

  it('keeps drafts private until published and blocks booking unpublished events', async () => {
    const event = await Event.create({
      eventCode: 'DRAFT-001',
      name: 'Private Preview',
      venue: 'Stage Hall',
      category: 'concert',
      startsAt: new Date(Date.now() + 86400000),
      ticketPrice: 40,
      totalSeats: 10,
      availableSeats: 10,
      status: 'draft',
    });

    const publicEvents = await request(app).get('/api/events');
    expect(publicEvents.status).toBe(200);
    expect(publicEvents.body.data.events).toHaveLength(0);

    const publicSearch = await request(app).get(
      '/api/events/search?name=Private'
    );
    expect(publicSearch.status).toBe(200);
    expect(publicSearch.body.data.events).toHaveLength(0);

    const publicDetails = await request(app).get(`/api/events/${event._id}`);
    expect(publicDetails.status).toBe(404);

    const unavailableBooking = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ tickets: 1 });
    expect(unavailableBooking.status).toBe(409);

    const forbiddenUpdate = await request(app)
      .patch(`/api/admin/events/${event._id}/status`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ status: 'published' });
    expect(forbiddenUpdate.status).toBe(403);

    const publish = await request(app)
      .patch(`/api/admin/events/${event._id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'published' });
    expect(publish.status).toBe(200);
    expect(publish.body.data.event.status).toBe('published');

    const visibleEvents = await request(app).get('/api/events');
    expect(visibleEvents.body.data.events.map((item) => item._id)).toContain(
      event._id.toString()
    );
  });

  it('accepts a safe image upload for an admin event and serves the saved image', async () => {
    const event = await Event.create({
      eventCode: 'POSTER-001',
      name: 'Poster Upload Event',
      venue: 'Stage Hall',
      category: 'theatre',
      startsAt: new Date(Date.now() + 86400000),
      ticketPrice: 40,
      totalSeats: 10,
      availableSeats: 10,
    });
    const onePixelPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pWQAAAAASUVORK5CYII=',
      'base64'
    );

    const upload = await request(app)
      .post(`/api/admin/events/${event._id}/poster`)
      .set('Authorization', `Bearer ${admin.token}`)
      .attach('poster', onePixelPng, {
        filename: 'poster.png',
        contentType: 'image/png',
      });

    expect(upload.status).toBe(200);
    expect(upload.body.data.event.imageUrl).toMatch(/^http:\/\/localhost:5000\/uploads\//);
    uploadedFile = path.join(
      process.cwd(),
      'uploads',
      path.basename(new URL(upload.body.data.event.imageUrl).pathname)
    );

    const servedImage = await request(app).get(
      new URL(upload.body.data.event.imageUrl).pathname
    );
    expect(servedImage.status).toBe(200);
    expect(servedImage.headers['content-type']).toMatch(/^image\/png/);

    const invalidImage = await request(app)
      .post(`/api/admin/events/${event._id}/poster`)
      .set('Authorization', `Bearer ${admin.token}`)
      .attach('poster', Buffer.from('not-an-image'), {
        filename: 'poster.svg',
        contentType: 'image/svg+xml',
      });
    expect(invalidImage.status).toBe(400);

    const spoofedImage = await request(app)
      .post(`/api/admin/events/${event._id}/poster`)
      .set('Authorization', `Bearer ${admin.token}`)
      .attach('poster', Buffer.from('not-a-png'), {
        filename: 'poster.png',
        contentType: 'image/png',
      });
    expect(spoofedImage.status).toBe(400);

    const rejectedUpload = await request(app)
      .post(`/api/admin/events/${event._id}/poster`)
      .set('Authorization', `Bearer ${customer.token}`)
      .attach('poster', Buffer.from('not-an-image'), {
        filename: 'payload.txt',
        contentType: 'text/plain',
      });
    expect(rejectedUpload.status).toBe(403);
  });
});
