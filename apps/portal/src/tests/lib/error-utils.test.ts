/**
 * Tests for error-utils.ts
 *
 * Tests isError, hasMessage, hasCode, getErrorMessage, getErrorCode, toError, getErrorDetails
 */

import { describe, it, expect } from 'vitest';

import {
  isError,
  hasMessage,
  hasCode,
  getErrorMessage,
  getErrorCode,
  toError,
  getErrorDetails,
} from '@/lib/error-utils';

describe('error-utils', () => {
  // ---------- isError ----------
  describe('isError', () => {
    it('returns true for Error instances', () => {
      expect(isError(new Error('test'))).toBe(true);
    });

    it('returns true for TypeError instances', () => {
      expect(isError(new TypeError('type error'))).toBe(true);
    });

    it('returns false for plain objects', () => {
      expect(isError({ message: 'not an error' })).toBe(false);
    });

    it('returns false for strings', () => {
      expect(isError('error string')).toBe(false);
    });

    it('returns false for null', () => {
      expect(isError(null)).toBe(false);
    });

    it('returns false for undefined', () => {
      expect(isError(undefined)).toBe(false);
    });

    it('returns false for numbers', () => {
      expect(isError(42)).toBe(false);
    });
  });

  // ---------- hasMessage ----------
  describe('hasMessage', () => {
    it('returns true for object with string message', () => {
      expect(hasMessage({ message: 'hello' })).toBe(true);
    });

    it('returns false for object with non-string message', () => {
      expect(hasMessage({ message: 42 })).toBe(false);
    });

    it('returns false for object without message', () => {
      expect(hasMessage({ code: 'ERR' })).toBe(false);
    });

    it('returns false for null', () => {
      expect(hasMessage(null)).toBe(false);
    });

    it('returns false for undefined', () => {
      expect(hasMessage(undefined)).toBe(false);
    });

    it('returns false for strings', () => {
      expect(hasMessage('hello')).toBe(false);
    });

    it('returns true for Error instances (they have message)', () => {
      expect(hasMessage(new Error('test'))).toBe(true);
    });
  });

  // ---------- hasCode ----------
  describe('hasCode', () => {
    it('returns true for object with string code', () => {
      expect(hasCode({ code: 'ERR_NOT_FOUND' })).toBe(true);
    });

    it('returns false for object with non-string code', () => {
      expect(hasCode({ code: 404 })).toBe(false);
    });

    it('returns false for object without code', () => {
      expect(hasCode({ message: 'hello' })).toBe(false);
    });

    it('returns false for null', () => {
      expect(hasCode(null)).toBe(false);
    });

    it('returns false for primitives', () => {
      expect(hasCode('hello')).toBe(false);
      expect(hasCode(42)).toBe(false);
    });
  });

  // ---------- getErrorMessage ----------
  describe('getErrorMessage', () => {
    it('extracts message from Error instance', () => {
      expect(getErrorMessage(new Error('something broke'))).toBe('something broke');
    });

    it('extracts message from object with message property', () => {
      expect(getErrorMessage({ message: 'custom error' })).toBe('custom error');
    });

    it('returns string errors directly', () => {
      expect(getErrorMessage('raw string error')).toBe('raw string error');
    });

    it('returns fallback for unknown types', () => {
      expect(getErrorMessage(42)).toBe('An unknown error occurred');
    });

    it('returns fallback for null', () => {
      expect(getErrorMessage(null)).toBe('An unknown error occurred');
    });

    it('returns fallback for undefined', () => {
      expect(getErrorMessage(undefined)).toBe('An unknown error occurred');
    });
  });

  // ---------- getErrorCode ----------
  describe('getErrorCode', () => {
    it('returns code from object with code property', () => {
      expect(getErrorCode({ code: 'ENOENT' })).toBe('ENOENT');
    });

    it('returns undefined when no code', () => {
      expect(getErrorCode(new Error('no code'))).toBeUndefined();
    });

    it('returns undefined for non-objects', () => {
      expect(getErrorCode('string')).toBeUndefined();
    });

    it('returns undefined for null', () => {
      expect(getErrorCode(null)).toBeUndefined();
    });
  });

  // ---------- toError ----------
  describe('toError', () => {
    it('returns same Error if already an Error', () => {
      const err = new Error('original');
      expect(toError(err)).toBe(err);
    });

    it('wraps string in Error', () => {
      const result = toError('string error');
      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe('string error');
    });

    it('wraps object with message in Error', () => {
      const result = toError({ message: 'obj error' });
      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe('obj error');
    });

    it('wraps unknown types with fallback message', () => {
      const result = toError(42);
      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe('An unknown error occurred');
    });
  });

  // ---------- getErrorDetails ----------
  describe('getErrorDetails', () => {
    it('returns object as-is for object errors', () => {
      const obj = { message: 'err', code: 'ERR' };
      expect(getErrorDetails(obj)).toBe(obj);
    });

    it('wraps non-objects in { value } wrapper', () => {
      expect(getErrorDetails('string error')).toEqual({ value: 'string error' });
    });

    it('wraps numbers in { value } wrapper', () => {
      expect(getErrorDetails(42)).toEqual({ value: 42 });
    });

    it('wraps null in { value } wrapper', () => {
      expect(getErrorDetails(null)).toEqual({ value: null });
    });

    it('wraps undefined in { value } wrapper', () => {
      expect(getErrorDetails(undefined)).toEqual({ value: undefined });
    });

    it('returns Error instance directly (it is an object)', () => {
      const err = new Error('test');
      expect(getErrorDetails(err)).toBe(err);
    });
  });
});
