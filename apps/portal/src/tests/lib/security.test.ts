/**
 * Tests for security.ts utility functions
 *
 * Tests sanitization, validation, rate limiting, password strength, and token generation.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock crypto.getRandomValues for generateSecureToken
const mockGetRandomValues = vi.fn();
Object.defineProperty(globalThis, 'crypto', {
  value: {
    ...globalThis.crypto,
    getRandomValues: (arr: Uint8Array) => {
      mockGetRandomValues(arr);
      for (let i = 0; i < arr.length; i++) {
        arr[i] = i % 256;
      }
      return arr;
    },
  },
  writable: true,
});

import {
  sanitizeString,
  isValidEmail,
  isValidPhone,
  sanitizeUrl,
  RateLimiter,
  validatePasswordStrength,
  escapeSQLWildcards,
  generateSecureToken,
  generateTempPassword,
} from '@/lib/security';

describe('Security Utilities', () => {
  // ============ sanitizeString ============

  describe('sanitizeString', () => {
    it('trims whitespace', () => {
      expect(sanitizeString('  hello  ')).toBe('hello');
    });

    it('removes < and > to prevent HTML injection', () => {
      expect(sanitizeString('<script>alert("xss")</script>')).toBe('scriptalert("xss")/script');
    });

    it('removes javascript: protocol', () => {
      expect(sanitizeString('javascript:alert(1)')).toBe('alert(1)');
    });

    it('removes event handlers', () => {
      expect(sanitizeString('onclick=alert(1)')).toBe('alert(1)');
      expect(sanitizeString('onmouseover=doEvil()')).toBe('doEvil()');
    });

    it('handles combined attack vectors', () => {
      const result = sanitizeString('  <img onerror=javascript:alert(1)>  ');
      expect(result).not.toContain('<');
      expect(result).not.toContain('>');
      expect(result).not.toContain('javascript:');
    });

    it('preserves normal text', () => {
      expect(sanitizeString('Hello World')).toBe('Hello World');
    });
  });

  // ============ isValidEmail ============

  describe('isValidEmail', () => {
    it('validates correct email', () => {
      expect(isValidEmail('test@example.com')).toBe(true);
    });

    it('validates email with subdomain', () => {
      expect(isValidEmail('user@mail.example.co.ke')).toBe(true);
    });

    it('rejects invalid emails', () => {
      expect(isValidEmail('not-an-email')).toBe(false);
      expect(isValidEmail('missing@')).toBe(false);
      expect(isValidEmail('@nodomain')).toBe(false);
      expect(isValidEmail('')).toBe(false);
    });
  });

  // ============ isValidPhone ============

  describe('isValidPhone', () => {
    it('validates Kenyan phone with +254 prefix', () => {
      expect(isValidPhone('+254712345678')).toBe(true);
    });

    it('validates Kenyan phone with 0 prefix', () => {
      expect(isValidPhone('0712345678')).toBe(true);
    });

    it('rejects invalid phone numbers', () => {
      expect(isValidPhone('123')).toBe(false);
      expect(isValidPhone('+255712345678')).toBe(false);
      expect(isValidPhone('0812345678')).toBe(false);
      expect(isValidPhone('')).toBe(false);
    });
  });

  // ============ sanitizeUrl ============

  describe('sanitizeUrl', () => {
    it('allows http URLs', () => {
      expect(sanitizeUrl('http://example.com')).toBe('http://example.com/');
    });

    it('allows https URLs', () => {
      expect(sanitizeUrl('https://example.com/path?q=1')).toBe('https://example.com/path?q=1');
    });

    it('rejects javascript: protocol', () => {
      expect(sanitizeUrl('javascript:alert(1)')).toBeNull();
    });

    it('rejects ftp: protocol', () => {
      expect(sanitizeUrl('ftp://files.example.com')).toBeNull();
    });

    it('rejects invalid URLs', () => {
      expect(sanitizeUrl('not a url')).toBeNull();
    });
  });

  // ============ RateLimiter ============

  describe('RateLimiter', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('allows requests within limit', () => {
      const limiter = new RateLimiter(3, 1000);
      expect(limiter.isAllowed('user1')).toBe(true);
      expect(limiter.isAllowed('user1')).toBe(true);
      expect(limiter.isAllowed('user1')).toBe(true);
    });

    it('blocks requests exceeding limit', () => {
      const limiter = new RateLimiter(2, 1000);
      expect(limiter.isAllowed('user1')).toBe(true);
      expect(limiter.isAllowed('user1')).toBe(true);
      expect(limiter.isAllowed('user1')).toBe(false);
    });

    it('tracks different keys independently', () => {
      const limiter = new RateLimiter(1, 1000);
      expect(limiter.isAllowed('user1')).toBe(true);
      expect(limiter.isAllowed('user2')).toBe(true);
      expect(limiter.isAllowed('user1')).toBe(false);
    });

    it('allows requests after window expires', () => {
      const limiter = new RateLimiter(1, 1000);
      expect(limiter.isAllowed('user1')).toBe(true);
      expect(limiter.isAllowed('user1')).toBe(false);
      vi.advanceTimersByTime(1001);
      expect(limiter.isAllowed('user1')).toBe(true);
    });

    it('reset clears requests for a key', () => {
      const limiter = new RateLimiter(1, 1000);
      expect(limiter.isAllowed('user1')).toBe(true);
      expect(limiter.isAllowed('user1')).toBe(false);
      limiter.reset('user1');
      expect(limiter.isAllowed('user1')).toBe(true);
    });
  });

  // ============ validatePasswordStrength ============

  describe('validatePasswordStrength', () => {
    it('rejects short passwords', () => {
      const result = validatePasswordStrength('Ab1!');
      expect(result.isValid).toBe(false);
      expect(result.feedback).toContain('Password must be at least 8 characters');
    });

    it('requires mixed case', () => {
      const result = validatePasswordStrength('password123!');
      expect(result.feedback).toContain('Include both uppercase and lowercase letters');
    });

    it('requires numbers', () => {
      const result = validatePasswordStrength('Password!!');
      expect(result.feedback).toContain('Include at least one number');
    });

    it('requires special characters', () => {
      const result = validatePasswordStrength('Password123');
      expect(result.feedback).toContain('Include at least one special character');
    });

    it('accepts strong password', () => {
      const result = validatePasswordStrength('MyStr0ng!Pass');
      expect(result.isValid).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(4);
    });

    it('penalizes common patterns - only numbers', () => {
      const result = validatePasswordStrength('12345678');
      expect(result.feedback).toContain('Avoid common patterns');
    });

    it('penalizes repeated characters', () => {
      const result = validatePasswordStrength('aaaaAAAA1!');
      expect(result.feedback).toContain('Avoid common patterns');
    });

    it('penalizes common passwords', () => {
      const result = validatePasswordStrength('password123');
      expect(result.feedback).toContain('Avoid common patterns');
    });

    it('gives higher score for longer passwords', () => {
      const short = validatePasswordStrength('Ab1!efgh');
      const long = validatePasswordStrength('Ab1!efghijklmn');
      expect(long.score).toBeGreaterThan(short.score);
    });
  });

  // ============ escapeSQLWildcards ============

  describe('escapeSQLWildcards', () => {
    it('escapes underscore', () => {
      expect(escapeSQLWildcards('hello_world')).toBe('hello\\_world');
    });

    it('escapes percent', () => {
      expect(escapeSQLWildcards('100%')).toBe('100\\%');
    });

    it('escapes both', () => {
      expect(escapeSQLWildcards('%_test_%')).toBe('\\%\\_test\\_\\%');
    });

    it('leaves normal text unchanged', () => {
      expect(escapeSQLWildcards('hello world')).toBe('hello world');
    });
  });

  // ============ generateSecureToken ============

  describe('generateSecureToken', () => {
    it('generates token with default length', () => {
      const token = generateSecureToken();
      expect(token).toHaveLength(64); // 32 bytes * 2 hex chars
    });

    it('generates token with custom length', () => {
      const token = generateSecureToken(16);
      expect(token).toHaveLength(32); // 16 bytes * 2 hex chars
    });

    it('generates hex string', () => {
      const token = generateSecureToken(8);
      expect(token).toMatch(/^[0-9a-f]+$/);
    });
  });

  // ============ generateTempPassword ============

  describe('generateTempPassword', () => {
    it('uses the CSPRNG (crypto.getRandomValues), not Math.random', () => {
      const mathRandomSpy = vi.spyOn(Math, 'random');
      mockGetRandomValues.mockClear();

      generateTempPassword();

      expect(mockGetRandomValues).toHaveBeenCalled();
      expect(mathRandomSpy).not.toHaveBeenCalled();
      mathRandomSpy.mockRestore();
    });

    it('honors the requested length', () => {
      expect(generateTempPassword(18)).toHaveLength(18);
      expect(generateTempPassword(24)).toHaveLength(24);
    });

    it('satisfies the password policy (lower, upper, digit, special)', () => {
      const pw = generateTempPassword();
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/[0-9]/);
      expect(pw).toMatch(/[!@#$%^&*]/);
    });
  });
});
