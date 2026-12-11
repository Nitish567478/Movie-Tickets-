import { describe, expect, it } from 'vitest';
import { registerSchema, loginSchema } from '../../src/validators/authSchemas.js';

describe('Auth validation schemas', () => {
  describe('registerSchema', () => {
    it('trims name, lowercases email, and strips client-supplied role', () => {
      const parsed = registerSchema.parse({
        name: '  Aarav Kumar  ',
        email: '  Aarav.Kumar@Example.COM ',
        password: 'StrongPassword123',
        role: 'admin',
      });

      expect(parsed).toEqual({
        name: 'Aarav Kumar',
        email: 'aarav.kumar@example.com',
        password: 'StrongPassword123',
      });
      expect(parsed.role).toBeUndefined();
    });

    it('rejects missing name, invalid email, and password under 8 characters', () => {
      const result = registerSchema.safeParse({
        name: '   ',
        email: 'invalid-email',
        password: '1234567',
      });

      expect(result.success).toBe(false);
      expect(result.error.issues.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('loginSchema', () => {
    it('normalizes email and validates non-empty password', () => {
      const parsed = loginSchema.parse({
        email: '  AARAV@EXAMPLE.COM ',
        password: 'StrongPassword123',
      });

      expect(parsed).toEqual({
        email: 'aarav@example.com',
        password: 'StrongPassword123',
      });
    });

    it('rejects empty password and invalid email', () => {
      const result = loginSchema.safeParse({
        email: 'bad',
        password: '',
      });

      expect(result.success).toBe(false);
    });
  });
});
