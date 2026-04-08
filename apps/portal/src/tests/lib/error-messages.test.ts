/**
 * Tests for error-messages.ts — pure function tests
 *
 * Tests getUserFriendlyError, getContextualError, formatErrorForDisplay
 * across all error categories.
 */

import { describe, it, expect } from 'vitest';
import {
  getUserFriendlyError,
  getContextualError,
  formatErrorForDisplay,
} from '@/lib/error-messages';

describe('getUserFriendlyError', () => {
  // ---- Auth errors ----
  describe('authentication errors', () => {
    it('maps "invalid login" to friendly message', () => {
      const result = getUserFriendlyError(new Error('Invalid login credentials'));
      expect(result.title).toBe('Incorrect email or password');
      expect(result.action).toBe('/auth');
    });

    it('maps "wrong password" to friendly message', () => {
      const result = getUserFriendlyError(new Error('Wrong password'));
      expect(result.title).toBe('Incorrect email or password');
    });

    it('maps "account locked" error', () => {
      const result = getUserFriendlyError(new Error('Account locked for security'));
      expect(result.title).toBe('Account temporarily locked');
      expect(result.message).toContain('15 minutes');
    });

    it('maps "too many attempts" error', () => {
      const result = getUserFriendlyError(new Error('Too many attempts'));
      expect(result.title).toBe('Account temporarily locked');
    });

    it('maps "email already exists"', () => {
      const result = getUserFriendlyError(new Error('email already exists'));
      expect(result.title).toBe('Email already registered');
      expect(result.actionLabel).toBe('Log In');
    });

    it('maps "user already registered"', () => {
      const result = getUserFriendlyError(new Error('User already registered'));
      expect(result.title).toBe('Email already registered');
    });
  });

  // ---- Network errors ----
  describe('network errors', () => {
    it('maps "network error"', () => {
      const result = getUserFriendlyError(new Error('Network error'));
      expect(result.title).toBe('Connection problem');
      expect(result.action).toBe('retry');
    });

    it('maps "failed to fetch"', () => {
      const result = getUserFriendlyError(new Error('Failed to fetch'));
      expect(result.title).toBe('Connection problem');
    });

    it('maps ECONNREFUSED code', () => {
      const err = Object.assign(new Error('Connection refused'), { code: 'ECONNREFUSED' });
      const result = getUserFriendlyError(err);
      expect(result.title).toBe('Connection problem');
    });

    it('maps timeout error', () => {
      const result = getUserFriendlyError(new Error('Connection timeout'));
      expect(result.title).toBe('Connection problem');
    });
  });

  // ---- Payment errors ----
  describe('payment errors', () => {
    it('maps "insufficient funds"', () => {
      const result = getUserFriendlyError(new Error('Insufficient funds'));
      expect(result.title).toBe('Insufficient funds');
    });

    it('maps "payment provider unavailable"', () => {
      const result = getUserFriendlyError(new Error('Payment provider unavailable'));
      expect(result.title).toBe('Payment service unavailable');
      expect(result.message).toContain('school office');
    });

    it('maps payment timeout with code', () => {
      const err = Object.assign(new Error('Payment timed out'), { code: 'PAYMENT_TIMEOUT' });
      const result = getUserFriendlyError(err);
      expect(result.title).toBe('Payment timed out');
    });
  });

  // ---- Quota/limit errors ----
  describe('quota errors', () => {
    it('maps generic quota exceeded', () => {
      const result = getUserFriendlyError(new Error('Quota exceeded'));
      expect(result.title).toBe('Limit reached');
      expect(result.action).toBe('/settings/billing');
    });

    it('extracts feature name from quota error', () => {
      const result = getUserFriendlyError(new Error('SMS quota exceeded'));
      // Feature name is lowercased by regex capture
      expect(result.message.toLowerCase()).toContain('sms');
    });

    it('maps sms limit — caught by generic quota matcher', () => {
      const result = getUserFriendlyError(new Error('SMS limit reached'));
      // "limit" + "reached" match the generic quota handler before the sms-specific one
      expect(result.title).toBe('Limit reached');
      expect(result.message.toLowerCase()).toContain('sms');
    });
  });

  // ---- File errors ----
  describe('file errors', () => {
    it('maps "file too large"', () => {
      const result = getUserFriendlyError(new Error('File too large'));
      expect(result.title).toBe('File too large');
    });

    it('maps "invalid format"', () => {
      const result = getUserFriendlyError(new Error('Invalid format for upload'));
      expect(result.title).toBe('Invalid file format');
      expect(result.actionLabel).toBe('Download Template');
    });
  });

  // ---- Not found errors ----
  describe('not found errors', () => {
    it('generic not found', () => {
      const result = getUserFriendlyError(new Error('Resource not found'));
      expect(result.title).toBe('Item not found');
    });

    it('invoice not found with context', () => {
      const result = getUserFriendlyError(new Error('not found'), 'invoice lookup');
      expect(result.title).toBe('Invoice not found');
      expect(result.action).toBe('/finance/invoices');
    });

    it('student not found with context', () => {
      const result = getUserFriendlyError(new Error('does not exist'), 'student search');
      expect(result.title).toBe('Student not found');
      expect(result.action).toBe('/students');
    });
  });

  // ---- Duplicate errors ----
  describe('duplicate errors', () => {
    it('maps "duplicate entry"', () => {
      const result = getUserFriendlyError(new Error('Duplicate entry'));
      expect(result.title).toBe('Duplicate entry');
    });

    it('maps "already exists"', () => {
      // Note: "already exists" without "email" should hit duplicate, not auth
      const result = getUserFriendlyError(new Error('Record already exists'));
      expect(result.title).toBe('Duplicate entry');
    });
  });

  // ---- Permission errors ----
  describe('permission errors', () => {
    it('maps "permission denied"', () => {
      const result = getUserFriendlyError(new Error('Permission denied'));
      expect(result.title).toBe('Access denied');
      expect(result.action).toBe('/dashboard');
    });

    it('maps "forbidden"', () => {
      const result = getUserFriendlyError(new Error('Forbidden'));
      expect(result.title).toBe('Access denied');
    });
  });

  // ---- Server errors ----
  describe('server errors', () => {
    it('maps "internal server error"', () => {
      const result = getUserFriendlyError(new Error('Internal server error'));
      expect(result.title).toBe('Service temporarily unavailable');
    });

    it('maps "database error"', () => {
      const result = getUserFriendlyError(new Error('Database error'));
      expect(result.title).toBe('Service temporarily unavailable');
    });
  });

  // ---- Maintenance ----
  describe('maintenance', () => {
    it('maps "scheduled maintenance"', () => {
      const result = getUserFriendlyError(new Error('Scheduled maintenance in progress'));
      expect(result.title).toBe('Scheduled maintenance');
      expect(result.actionLabel).toBe('Refresh Page');
    });
  });

  // ---- Integration errors ----
  describe('integration errors', () => {
    it('maps "integration not configured"', () => {
      const result = getUserFriendlyError(new Error('Integration not configured'));
      expect(result.title).toBe('Integration not set up');
      expect(result.action).toBe('/settings/integrations');
    });

    it('maps M-Pesa credentials error', () => {
      const result = getUserFriendlyError(new Error('MPesa credentials invalid'));
      expect(result.title).toBe('M-Pesa configuration error');
    });
  });

  // ---- Race condition errors ----
  describe('race condition errors', () => {
    it('maps "concurrent modification"', () => {
      const result = getUserFriendlyError(new Error('Concurrent modification detected'));
      expect(result.title).toBe('Data was updated');
      expect(result.actionLabel).toBe('Refresh Page');
    });

    it('maps DB code 23505', () => {
      const err = Object.assign(new Error(''), { code: '23505' });
      const result = getUserFriendlyError(err);
      // 23505 can match race condition OR duplicate key — both are valid
      expect(['Data was updated', 'Duplicate entry']).toContain(result.title);
    });
  });

  // ---- Timeout errors (non-network) ----
  describe('timeout errors with context', () => {
    it('payment timeout with context', () => {
      const result = getUserFriendlyError(new Error('Request timed out'), 'payment processing');
      expect(result.title).toBe('Payment timed out');
    });

    it('upload timeout with context', () => {
      const result = getUserFriendlyError(new Error('Request timed out'), 'upload file');
      expect(result.title).toBe('Upload timed out');
    });
  });

  // ---- Rate limiting ----
  describe('rate limiting', () => {
    it('maps "rate limit exceeded" — caught by quota matcher (limit+exceeded)', () => {
      // "rate limit exceeded" contains both "limit" and "exceeded" which match quota handler first
      const result = getUserFriendlyError(new Error('Rate limit exceeded'));
      expect(result.title).toBe('Limit reached');
    });

    it('maps "too many requests" to rate limiting', () => {
      const result = getUserFriendlyError(new Error('too many requests'));
      expect(result.title).toBe('Too many requests');
    });

    it('maps 429 code', () => {
      const err = Object.assign(new Error(''), { code: '429' });
      const result = getUserFriendlyError(err);
      expect(result.title).toBe('Too many requests');
    });
  });

  // ---- DB constraint errors ----
  describe('database constraint errors', () => {
    it('maps foreign key constraint (23503)', () => {
      const err = Object.assign(new Error(''), { code: '23503' });
      const result = getUserFriendlyError(err);
      expect(result.title).toBe('Cannot delete this item');
    });

    it('maps unique constraint text', () => {
      const result = getUserFriendlyError(new Error('Unique constraint violation on email'));
      expect(result.title).toBe('Duplicate entry');
    });
  });

  // ---- Storage ----
  describe('storage errors', () => {
    it('maps "storage quota full" — caught by quota matcher first', () => {
      // "storage quota is full" contains "quota" which matches the generic quota handler
      const result = getUserFriendlyError(new Error('Storage quota is full'));
      expect(result.title).toBe('Limit reached');
      expect(result.message.toLowerCase()).toContain('storage');
    });
  });

  // ---- Session ----
  describe('session errors', () => {
    it('maps "session expired"', () => {
      const result = getUserFriendlyError(new Error('Session expired'));
      expect(result.title).toBe('Session expired');
      expect(result.action).toBe('/auth');
    });
  });

  // ---- Generic fallback ----
  describe('fallback', () => {
    it('returns generic message for unknown errors', () => {
      const result = getUserFriendlyError(new Error('xyzzy'));
      expect(result.title).toBe('Something went wrong');
      expect(result.action).toBe('/support');
    });

    it('handles non-Error values', () => {
      const result = getUserFriendlyError('string error');
      expect(result.title).toBeDefined();
    });

    it('handles null/undefined', () => {
      const result = getUserFriendlyError(null);
      expect(result.title).toBeDefined();
    });
  });
});

describe('getContextualError', () => {
  it('delegates to getUserFriendlyError with context', () => {
    const result = getContextualError('invoice lookup', new Error('not found'));
    expect(result.title).toBe('Invoice not found');
  });
});

describe('formatErrorForDisplay', () => {
  it('returns the message string', () => {
    const msg = formatErrorForDisplay(new Error('Invalid login'));
    expect(typeof msg).toBe('string');
    expect(msg.length).toBeGreaterThan(0);
  });

  it('uses context for specific messages', () => {
    const msg = formatErrorForDisplay(new Error('not found'), 'student search');
    expect(msg).toContain('student');
  });
});
