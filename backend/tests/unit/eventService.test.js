import { describe, expect, it, vi } from 'vitest';
import eventService from '../../src/services/eventService.js';

describe('eventService unit tests', () => {
  it('rejects deletion with 409 Conflict when confirmed bookings exist', async () => {
    const repo = {
      findById: vi.fn().mockResolvedValue({ _id: 'evt-1', name: 'Concert' }),
      deleteById: vi.fn(),
    };
    const bookingChecker = {
      hasConfirmedBookingsForEvent: vi.fn().mockResolvedValue(true),
    };

    await expect(
      eventService.deleteEvent('evt-1', { repo, bookingChecker })
    ).rejects.toMatchObject({ statusCode: 409 });

    expect(repo.deleteById).not.toHaveBeenCalled();
  });

  it('deletes event when no confirmed bookings exist', async () => {
    const deleted = { _id: 'evt-1', name: 'Concert' };
    const repo = {
      findById: vi.fn().mockResolvedValue(deleted),
      deleteById: vi.fn().mockResolvedValue(deleted),
    };
    const bookingChecker = {
      hasConfirmedBookingsForEvent: vi.fn().mockResolvedValue(false),
    };

    const result = await eventService.deleteEvent('evt-1', {
      repo,
      bookingChecker,
    });

    expect(result).toEqual(deleted);
    expect(repo.deleteById).toHaveBeenCalledWith('evt-1');
  });
});
