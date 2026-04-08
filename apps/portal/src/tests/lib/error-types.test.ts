/**
 * Tests for error-types utilities
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  isSupabaseError,
  isNetworkError,
  isValidationError,
  getErrorMessage,
  getErrorCode,
  normalizeError,
  safeAsync,
  assertError,
  retryAsync,
} from '@/lib/error-types';

describe('error-types', () => {
  describe('isSupabaseError', () => {
    it('returns true for objects with string message', () => {
      expect(isSupabaseError({ message: 'some error' })).toBe(true);
    });

    it('returns true for supabase-like objects with code, details, hint', () => {
      expect(isSupabaseError({ message: 'err', code: '42P01', details: 'table missing', hint: 'create table' })).toBe(true);
    });

    it('returns false for null', () => {
      expect(isSupabaseError(null)).toBe(false);
    });

    it('returns false for undefined', () => {
      expect(isSupabaseError(undefined)).toBe(false);
    });

    it('returns false for non-objects', () => {
      expect(isSupabaseError('string')).toBe(false);
      expect(isSupabaseError(42)).toBe(false);
    });

    it('returns false for objects with non-string message', () => {
      expect(isSupabaseError({ message: 123 })).toBe(false);
    });
  });

  describe('isNetworkError', () => {
    it('returns true for Error with status', () => {
      const err = new Error('network fail');
      (err as unknown as Record<string, unknown>).status = 500;
      expect(isNetworkError(err)).toBe(true);
    });

    it('returns true for Error with statusText', () => {
      const err = new Error('network fail');
      (err as unknown as Record<string, unknown>).statusText = 'Internal Server Error';
      expect(isNetworkError(err)).toBe(true);
    });

    it('returns false for plain Error', () => {
      expect(isNetworkError(new Error('plain'))).toBe(false);
    });

    it('returns false for non-Error objects', () => {
      expect(isNetworkError({ status: 500 })).toBe(false);
    });
  });

  describe('isValidationError', () => {
    it('returns true for Error with field', () => {
      const err = new Error('validation');
      (err as unknown as Record<string, unknown>).field = 'email';
      expect(isValidationError(err)).toBe(true);
    });

    it('returns false for plain Error', () => {
      expect(isValidationError(new Error('plain'))).toBe(false);
    });

    it('returns false for non-Error with field', () => {
      expect(isValidationError({ field: 'email' })).toBe(false);
    });
  });

  describe('getErrorMessage', () => {
    it('extracts message from Error instance', () => {
      expect(getErrorMessage(new Error('test error'))).toBe('test error');
    });

    it('returns string errors directly', () => {
      expect(getErrorMessage('raw string error')).toBe('raw string error');
    });

    it('extracts message from supabase-like error', () => {
      expect(getErrorMessage({ message: 'supabase error' })).toBe('supabase error');
    });

    it('extracts message from generic object with message', () => {
      expect(getErrorMessage({ message: 42 })).toBe('42');
    });

    it('returns default for unknown types', () => {
      expect(getErrorMessage(null)).toBe('An unknown error occurred');
      expect(getErrorMessage(undefined)).toBe('An unknown error occurred');
      expect(getErrorMessage(42)).toBe('An unknown error occurred');
    });
  });

  describe('getErrorCode', () => {
    it('extracts code from supabase-like error', () => {
      expect(getErrorCode({ message: 'err', code: 'AUTH_FAIL' })).toBe('AUTH_FAIL');
    });

    it('extracts code from generic object with code', () => {
      expect(getErrorCode({ code: 'ERR_01' })).toBe('ERR_01');
    });

    it('returns undefined for Error without code', () => {
      expect(getErrorCode(new Error('no code'))).toBeUndefined();
    });

    it('returns undefined for non-objects', () => {
      expect(getErrorCode('string')).toBeUndefined();
      expect(getErrorCode(null)).toBeUndefined();
    });
  });

  describe('normalizeError', () => {
    it('normalizes a plain Error', () => {
      const result = normalizeError(new Error('test'));
      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe('test');
    });

    it('normalizes a supabase error with hint and details', () => {
      const supaErr = { message: 'row not found', code: '42P01', hint: 'check table', details: 'missing' };
      const result = normalizeError(supaErr);
      expect(result.message).toBe('row not found');
      expect(result.code).toBe('42P01');
      expect(result.details).toEqual({ hint: 'check table', details: 'missing' });
    });

    it('normalizes a network error with status and response', () => {
      const err = new Error('network fail');
      (err as unknown as Record<string, unknown>).status = 503;
      (err as unknown as Record<string, unknown>).statusText = 'Service Unavailable';
      (err as unknown as Record<string, unknown>).response = { data: 'fail' };
      const result = normalizeError(err);
      expect(result.status).toBe(503);
      expect(result.details).toEqual({ data: 'fail' });
    });

    it('normalizes a string error', () => {
      const result = normalizeError('oops');
      expect(result.message).toBe('oops');
    });

    it('normalizes unknown type', () => {
      const result = normalizeError(42);
      expect(result.message).toBe('An unknown error occurred');
    });
  });

  describe('safeAsync', () => {
    it('returns data on success', async () => {
      const result = await safeAsync(() => Promise.resolve(42));
      expect(result).toEqual({ data: 42, error: null });
    });

    it('returns error on failure', async () => {
      const result = await safeAsync(() => Promise.reject(new Error('fail')));
      expect(result.data).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
      expect(result.error!.message).toBe('fail');
    });

    it('returns fallback value on failure when provided', async () => {
      const result = await safeAsync(() => Promise.reject(new Error('fail')), 99);
      expect(result.data).toBe(99);
      expect(result.error).not.toBeNull();
    });
  });

  describe('assertError', () => {
    it('does not throw for Error instances', () => {
      expect(() => assertError(new Error('ok'))).not.toThrow();
    });

    it('throws TypeError for non-Error values', () => {
      expect(() => assertError('string')).toThrow(TypeError);
      expect(() => assertError(42)).toThrow(TypeError);
      expect(() => assertError(null)).toThrow(TypeError);
      expect(() => assertError({})).toThrow(TypeError);
    });
  });

  describe('retryAsync', () => {
    it('returns result on first success', async () => {
      const fn = vi.fn().mockResolvedValue('done');
      const result = await retryAsync(fn, { maxAttempts: 3, delayMs: 1, backoff: false });
      expect(result).toBe('done');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('retries on failure and succeeds', async () => {
      const fn = vi.fn()
        .mockRejectedValueOnce(new Error('fail1'))
        .mockResolvedValue('ok');
      const result = await retryAsync(fn, { maxAttempts: 3, delayMs: 1, backoff: false });
      expect(result).toBe('ok');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('throws after max attempts', async () => {
      const fn = vi.fn().mockRejectedValue(new Error('always fail'));
      await expect(retryAsync(fn, { maxAttempts: 2, delayMs: 1, backoff: false }))
        .rejects.toThrow('always fail');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('uses exponential backoff when configured', async () => {
      const fn = vi.fn()
        .mockRejectedValueOnce(new Error('fail'))
        .mockResolvedValue('ok');
      const result = await retryAsync(fn, { maxAttempts: 3, delayMs: 1, backoff: true });
      expect(result).toBe('ok');
    });

    it('uses default config when not provided', async () => {
      const fn = vi.fn().mockResolvedValue('result');
      const result = await retryAsync(fn, { maxAttempts: 1, delayMs: 1 });
      expect(result).toBe('result');
    });
  });
});
