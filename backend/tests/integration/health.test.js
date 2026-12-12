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

  it('allows CORS from the deployed Vercel frontend and blocks untrusted origins', async () => {
    const allowedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://movie-tickets-topaz.vercel.app');
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe(
      'https://movie-tickets-topaz.vercel.app'
    );

    const blockedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted.example.com');
    expect(blockedRes.status).toBe(403);
  });
});
