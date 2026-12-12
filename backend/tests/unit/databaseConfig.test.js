import { beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { connectDatabase } from '../../src/config/database.js';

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
});
