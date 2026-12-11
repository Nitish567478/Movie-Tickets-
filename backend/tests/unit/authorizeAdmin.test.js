import { describe, expect, it, vi } from 'vitest';
import authorizeAdmin from '../../src/middleware/authorizeAdmin.js';

describe('authorizeAdmin middleware', () => {
  it('calls next with 401 ApiError when user is not attached to request', () => {
    const req = {};
    const res = {};
    const next = vi.fn();

    authorizeAdmin(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.statusCode).toBe(401);
  });

  it('calls next with 403 ApiError when authenticated user is not an admin', () => {
    const req = { user: { id: 'u1', role: 'user' } };
    const res = {};
    const next = vi.fn();

    authorizeAdmin(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.statusCode).toBe(403);
  });

  it('calls next with no error when authenticated user is an admin', () => {
    const req = { user: { id: 'a1', role: 'admin' } };
    const res = {};
    const next = vi.fn();

    authorizeAdmin(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });
});
