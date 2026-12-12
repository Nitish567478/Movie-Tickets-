import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';

describe('Test runner and Express app foundation', () => {
  it('responds with 200 on GET /api/health', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: 'API is healthy',
      data: { status: 'ok' },
    });
  });

  it('allows CORS preflight and requests from deployed Vercel origins and blocks untrusted origins', async () => {
    for (const origin of [
      'https://movie-tickets-frontend-ruddy.vercel.app',
      'https://movie-tickets-topaz.vercel.app',
    ]) {
      const preflight = await request(app)
        .options('/api/events')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'Content-Type,Authorization');
      expect(preflight.status).toBe(204);
      expect(preflight.headers['access-control-allow-origin']).toBe(origin);

      const allowedRes = await request(app)
        .get('/api/health')
        .set('Origin', origin);
      expect(allowedRes.status).toBe(200);
      expect(allowedRes.headers['access-control-allow-origin']).toBe(origin);
    }

    for (const badOrigin of [
      'https://untrusted.example.com',
      'https://other-project.vercel.app',
    ]) {
      const blockedRes = await request(app)
        .get('/api/health')
        .set('Origin', badOrigin);
      expect(blockedRes.status).toBe(403);
    }
  });
});
