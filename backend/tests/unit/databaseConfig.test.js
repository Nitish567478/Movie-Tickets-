import { beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { connectDatabase } from '../../src/config/database.js';
import { getUploadedPosterUrl } from '../../src/middleware/uploadEventPoster.js';

describe('database connection configuration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('throws when MONGODB_URI is missing', async () => {
    const prev = process.env.MONGODB_URI;
    delete process.env.MONGODB_URI;
    try {
      await expect(connectDatabase()).rejects.toThrow(
        /MONGODB_URI environment variable is required/i
      );
    } finally {
      if (prev !== undefined) process.env.MONGODB_URI = prev;
    }
  });

  it('connects with serverSelectionTimeoutMS option for cloud hosting resilience', async () => {
    const connectSpy = vi
      .spyOn(mongoose, 'connect')
      .mockResolvedValueOnce(mongoose);

    await connectDatabase('mongodb://127.0.0.1:27017/stagepass_test');

    expect(connectSpy).toHaveBeenCalledWith(
      'mongodb://127.0.0.1:27017/stagepass_test',
      expect.objectContaining({
        serverSelectionTimeoutMS: 10000,
      })
    );
  });

  it('uses PUBLIC_API_URL or RENDER_EXTERNAL_URL for uploaded poster URLs', () => {
    const prevPublic = process.env.PUBLIC_API_URL;
    const prevRender = process.env.RENDER_EXTERNAL_URL;
    delete process.env.PUBLIC_API_URL;
    process.env.RENDER_EXTERNAL_URL = 'https://movie-tickets-1.onrender.com/';

    try {
      expect(getUploadedPosterUrl('poster.png')).toBe(
        'https://movie-tickets-1.onrender.com/uploads/poster.png'
      );

      process.env.PUBLIC_API_URL = 'https://custom.stagepass.example';
      expect(getUploadedPosterUrl('poster.png')).toBe(
        'https://custom.stagepass.example/uploads/poster.png'
      );
    } finally {
      if (prevPublic !== undefined) process.env.PUBLIC_API_URL = prevPublic;
      else delete process.env.PUBLIC_API_URL;
      if (prevRender !== undefined) process.env.RENDER_EXTERNAL_URL = prevRender;
      else delete process.env.RENDER_EXTERNAL_URL;
    }
  });
});
