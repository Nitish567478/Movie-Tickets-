import { describe, expect, it, vi } from 'vitest';
import { seedAdminAccount } from '../../src/scripts/seedAdmin.js';

describe('seedAdminAccount', () => {
  it('throws a clear error when required admin env variables are missing', async () => {
    const repo = { findByEmail: vi.fn(), create: vi.fn() };

    await expect(
      seedAdminAccount({ ADMIN_EMAIL: 'admin@example.com' }, repo)
    ).rejects.toThrow(/ADMIN_NAME|ADMIN_PASSWORD/i);

    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rejects placeholder or short admin passwords', async () => {
    const repo = { findByEmail: vi.fn(), create: vi.fn() };

    await expect(
      seedAdminAccount(
        {
          ADMIN_NAME: 'Assessment Admin',
          ADMIN_EMAIL: 'admin@example.com',
          ADMIN_PASSWORD: 'replace_with_a_secure_local_password',
        },
        repo
      )
    ).rejects.toThrow(/placeholder|secure/i);
  });

  it('creates an admin user with hashed password when none exists', async () => {
    const repo = {
      findByEmail: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation(async (data) => ({
        _id: 'admin-id-1',
        ...data,
      })),
    };

    const result = await seedAdminAccount(
      {
        ADMIN_NAME: 'Assessment Admin',
        ADMIN_EMAIL: 'Admin@Example.com',
        ADMIN_PASSWORD: 'AdminStrongPassword123',
      },
      repo
    );

    expect(result.created).toBe(true);
    expect(repo.create).toHaveBeenCalledTimes(1);
    const createdArg = repo.create.mock.calls[0][0];
    expect(createdArg.email).toBe('admin@example.com');
    expect(createdArg.role).toBe('admin');
    expect(createdArg.passwordHash).not.toBe('AdminStrongPassword123');
  });

  it('is idempotent when the admin account already exists', async () => {
    const repo = {
      findByEmail: vi.fn().mockResolvedValue({
        _id: 'existing-admin',
        email: 'admin@example.com',
        role: 'admin',
      }),
      create: vi.fn(),
    };

    const result = await seedAdminAccount(
      {
        ADMIN_NAME: 'Assessment Admin',
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'AdminStrongPassword123',
      },
      repo
    );

    expect(result.created).toBe(false);
    expect(repo.create).not.toHaveBeenCalled();
  });
});
