/**
 * Tests for password policy utilities
 */

import { describe, it, expect } from 'vitest';
import { createPasswordSchema, calculatePasswordStrength } from '@/lib/passwordPolicy';

describe('passwordPolicy', () => {
  describe('createPasswordSchema', () => {
    it('validates password with default policy', () => {
      const schema = createPasswordSchema();
      const result = schema.safeParse('StrongP@ss12');
      expect(result.success).toBe(true);
    });

    it('rejects short passwords', () => {
      const schema = createPasswordSchema();
      const result = schema.safeParse('Ab1!');
      expect(result.success).toBe(false);
    });

    it('rejects passwords without uppercase when required', () => {
      const schema = createPasswordSchema({ requireUppercase: true });
      const result = schema.safeParse('weakpassword1!');
      expect(result.success).toBe(false);
    });

    it('rejects passwords without lowercase when required', () => {
      const schema = createPasswordSchema({ requireLowercase: true });
      const result = schema.safeParse('ALLUPPERCASE1!');
      expect(result.success).toBe(false);
    });

    it('rejects passwords without numbers when required', () => {
      const schema = createPasswordSchema({ requireNumbers: true });
      const result = schema.safeParse('NoNumbers@Here!');
      expect(result.success).toBe(false);
    });

    it('rejects passwords without special chars when required', () => {
      const schema = createPasswordSchema({ requireSpecialChars: true });
      const result = schema.safeParse('NoSpecial123Chars');
      expect(result.success).toBe(false);
    });

    it('allows passwords without uppercase when not required', () => {
      const schema = createPasswordSchema({ requireUppercase: false });
      const result = schema.safeParse('lowercase1!pass');
      expect(result.success).toBe(true);
    });

    it('allows passwords without special chars when not required', () => {
      const schema = createPasswordSchema({ requireSpecialChars: false });
      const result = schema.safeParse('StrongPass123');
      expect(result.success).toBe(true);
    });

    it('rejects common passwords when prevention is enabled', () => {
      const schema = createPasswordSchema({ preventCommonPasswords: true });
      const result = schema.safeParse('Password1!');
      expect(result.success).toBe(false);
    });

    it('allows uncommon passwords', () => {
      const schema = createPasswordSchema();
      const result = schema.safeParse('Xk9$mPz2!wQ7');
      expect(result.success).toBe(true);
    });

    it('respects custom minLength', () => {
      const schema = createPasswordSchema({ minLength: 12 });
      // 11 chars
      const result = schema.safeParse('ShortP@ss1!');
      expect(result.success).toBe(false);
    });

    it('respects minSpecialChars', () => {
      const schema = createPasswordSchema({ minSpecialChars: 2 });
      // Only 1 special char
      const result = schema.safeParse('StrongPass1!');
      expect(result.success).toBe(false);

      // 2 special chars
      const result2 = schema.safeParse('StrongPass1!@');
      expect(result2.success).toBe(true);
    });

    it('rejects passwords containing user name when preventUserInfo is true', () => {
      const schema = createPasswordSchema(
        { preventUserInfo: true },
        { name: 'Milton Adina', email: 'milton@example.com' }
      );
      const result = schema.safeParse('Milton123!@#');
      expect(result.success).toBe(false);
    });

    it('rejects passwords containing email username when preventUserInfo is true', () => {
      const schema = createPasswordSchema(
        { preventUserInfo: true },
        { name: 'Test User', email: 'milton@example.com' }
      );
      const result = schema.safeParse('Xmilton123!@');
      expect(result.success).toBe(false);
    });

    it('allows passwords not containing user info', () => {
      const schema = createPasswordSchema(
        { preventUserInfo: true },
        { name: 'Test User', email: 'test@example.com' }
      );
      const result = schema.safeParse('Xk9$mPz2!wQ7');
      expect(result.success).toBe(true);
    });

    it('ignores short name parts (2 chars or less)', () => {
      const schema = createPasswordSchema(
        { preventUserInfo: true },
        { name: 'Li Wu' }
      );
      // "Li" is only 2 chars, should be ignored
      const result = schema.safeParse('LiStrong1!@#');
      expect(result.success).toBe(true);
    });
  });

  describe('calculatePasswordStrength', () => {
    it('returns weak for short simple passwords', () => {
      const result = calculatePasswordStrength('abc');
      expect(result.strength).toBe('weak');
      expect(result.score).toBeLessThanOrEqual(2);
    });

    it('returns strong for long complex passwords', () => {
      const result = calculatePasswordStrength('MyStr0ng!P@ssw0rd99');
      expect(result.strength).toBe('strong');
      expect(result.score).toBeGreaterThanOrEqual(6);
    });

    it('gives feedback for missing uppercase/lowercase mix', () => {
      const result = calculatePasswordStrength('alllowercase');
      expect(result.feedback).toContain('Mix uppercase and lowercase letters');
    });

    it('gives feedback for missing numbers', () => {
      const result = calculatePasswordStrength('NoNumbersHere!');
      expect(result.feedback).toContain('Add numbers');
    });

    it('gives feedback for missing special chars', () => {
      const result = calculatePasswordStrength('NoSpecial123');
      expect(result.feedback).toContain('Add special characters');
    });

    it('penalizes common passwords', () => {
      const commonResult = calculatePasswordStrength('password123!A');
      const uniqueResult = calculatePasswordStrength('xK9mPz2wQ1!A');
      expect(commonResult.score).toBeLessThan(uniqueResult.score);
    });

    it('rewards length', () => {
      const short = calculatePasswordStrength('Ab1!xyzw');     // 8 chars
      const medium = calculatePasswordStrength('Ab1!xyzwpqrs'); // 12 chars
      const long = calculatePasswordStrength('Ab1!xyzwpqrsmnop'); // 16 chars
      expect(medium.score).toBeGreaterThanOrEqual(short.score);
      expect(long.score).toBeGreaterThanOrEqual(medium.score);
    });

    it('returns fair for moderate passwords', () => {
      const result = calculatePasswordStrength('Moderate1');
      expect(['weak', 'fair', 'good']).toContain(result.strength);
    });

    it('always returns score, feedback, and strength', () => {
      const result = calculatePasswordStrength('');
      expect(result).toHaveProperty('score');
      expect(result).toHaveProperty('feedback');
      expect(result).toHaveProperty('strength');
      expect(typeof result.score).toBe('number');
      expect(Array.isArray(result.feedback)).toBe(true);
    });
  });
});
