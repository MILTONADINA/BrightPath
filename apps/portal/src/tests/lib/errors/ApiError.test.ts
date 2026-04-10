/**
 * Tests for lib/errors/ApiError.ts
 *
 * Tests ApiError class, static factories, getUserMessage, toJSON, isApiError, wrapError.
 */

import { describe, it, expect } from 'vitest';
import { ApiError, isApiError, wrapError } from '@/lib/errors/ApiError';

describe('ApiError', () => {
  // ========== Constructor ==========
  describe('constructor', () => {
    it('creates an instance with default values', () => {
      const err = new ApiError('Something went wrong');
      expect(err.message).toBe('Something went wrong');
      expect(err.code).toBe('UNKNOWN');
      expect(err.statusCode).toBe(500);
      expect(err.isRetryable).toBe(false);
      expect(err.name).toBe('ApiError');
    });

    it('accepts custom code, statusCode, and isRetryable', () => {
      const err = new ApiError('Not found', 'NOT_FOUND', { statusCode: 404, isRetryable: false });
      expect(err.code).toBe('NOT_FOUND');
      expect(err.statusCode).toBe(404);
      expect(err.isRetryable).toBe(false);
    });

    it('stores originalError and context', () => {
      const original = new Error('original');
      const err = new ApiError('Wrapped', 'DATABASE_ERROR', {
        originalError: original,
        context: { entity: 'Student', operation: 'create' },
      });
      expect(err.originalError).toBe(original);
      expect(err.context?.entity).toBe('Student');
    });

    it('is an instance of Error', () => {
      expect(new ApiError('test')).toBeInstanceOf(Error);
    });
  });

  // ========== Static factories ==========
  describe('ApiError.notFound', () => {
    it('creates NOT_FOUND error without id', () => {
      const err = ApiError.notFound('Student');
      expect(err.code).toBe('NOT_FOUND');
      expect(err.statusCode).toBe(404);
      expect(err.message).toBe('Student not found');
    });

    it('creates NOT_FOUND error with id', () => {
      const err = ApiError.notFound('Student', '123');
      expect(err.message).toBe('Student with ID 123 not found');
      expect(err.context?.entityId).toBe('123');
    });
  });

  describe('ApiError.unauthorized', () => {
    it('creates UNAUTHORIZED with default message', () => {
      const err = ApiError.unauthorized();
      expect(err.code).toBe('UNAUTHORIZED');
      expect(err.statusCode).toBe(401);
      expect(err.message).toBe('Authentication required');
    });

    it('accepts custom message', () => {
      const err = ApiError.unauthorized('Token expired');
      expect(err.message).toBe('Token expired');
    });
  });

  describe('ApiError.forbidden', () => {
    it('creates FORBIDDEN error', () => {
      const err = ApiError.forbidden();
      expect(err.code).toBe('FORBIDDEN');
      expect(err.statusCode).toBe(403);
    });

    it('accepts custom message', () => {
      const err = ApiError.forbidden('Admin only');
      expect(err.message).toBe('Admin only');
    });
  });

  describe('ApiError.validation', () => {
    it('creates VALIDATION_ERROR with field context', () => {
      const err = ApiError.validation('Email is required', 'email');
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.statusCode).toBe(400);
    });
  });

  describe('ApiError.fromSupabase', () => {
    it('maps 23505 (unique violation) to CONFLICT', () => {
      const err = ApiError.fromSupabase({ message: 'duplicate', code: '23505' });
      expect(err.code).toBe('CONFLICT');
      expect(err.statusCode).toBe(409);
    });

    it('maps PGRST116 to NOT_FOUND', () => {
      const err = ApiError.fromSupabase({ message: 'row not found', code: 'PGRST116' });
      expect(err.code).toBe('NOT_FOUND');
    });

    it('maps 401 to UNAUTHORIZED with isRetryable false', () => {
      const err = ApiError.fromSupabase({ message: 'unauthorized', code: '401' });
      expect(err.code).toBe('UNAUTHORIZED');
      expect(err.isRetryable).toBe(false);
    });

    it('maps 429 to RATE_LIMITED with isRetryable true', () => {
      const err = ApiError.fromSupabase({ message: 'too many requests', code: '429' });
      expect(err.code).toBe('RATE_LIMITED');
      expect(err.isRetryable).toBe(true);
    });

    it('maps NETWORK_ERROR code to NETWORK_ERROR with isRetryable true', () => {
      const err = ApiError.fromSupabase({ message: 'network', code: 'NETWORK_ERROR' });
      expect(err.code).toBe('NETWORK_ERROR');
      expect(err.isRetryable).toBe(true);
    });

    it('prepends context to message when provided', () => {
      const err = ApiError.fromSupabase({ message: 'error' }, 'Saving student');
      expect(err.message).toBe('Saving student: error');
    });

    it('maps unknown code to DATABASE_ERROR', () => {
      const err = ApiError.fromSupabase({ message: 'oops', code: 'XYZ999' });
      expect(err.code).toBe('DATABASE_ERROR');
    });

    it('maps undefined code to UNKNOWN', () => {
      const err = ApiError.fromSupabase({ message: 'no code' });
      expect(err.code).toBe('UNKNOWN');
    });
  });

  // ========== getUserMessage ==========
  describe('getUserMessage', () => {
    it('returns entity-aware message for NOT_FOUND', () => {
      const err = ApiError.notFound('Invoice');
      expect(err.getUserMessage()).toContain('Invoice');
    });

    it('returns generic not found when no entity', () => {
      const err = new ApiError('not found', 'NOT_FOUND');
      expect(err.getUserMessage()).toContain('could not be found');
    });

    it('returns sign-in message for UNAUTHORIZED', () => {
      expect(ApiError.unauthorized().getUserMessage()).toContain('sign in');
    });

    it('returns permission message for FORBIDDEN', () => {
      expect(ApiError.forbidden().getUserMessage()).toContain('permission');
    });

    it('returns original message for VALIDATION_ERROR', () => {
      const err = ApiError.validation('Name is required');
      expect(err.getUserMessage()).toBe('Name is required');
    });

    it('returns conflict message for CONFLICT', () => {
      const err = new ApiError('dup', 'CONFLICT');
      expect(err.getUserMessage()).toContain('conflicts');
    });

    it('returns rate limit message for RATE_LIMITED', () => {
      const err = new ApiError('too many', 'RATE_LIMITED');
      expect(err.getUserMessage()).toContain('Too many requests');
    });

    it('returns connection message for NETWORK_ERROR', () => {
      const err = new ApiError('net', 'NETWORK_ERROR');
      expect(err.getUserMessage()).toContain('Network error');
    });

    it('returns database message for DATABASE_ERROR', () => {
      const err = new ApiError('db', 'DATABASE_ERROR');
      expect(err.getUserMessage()).toContain('database error');
    });

    it('returns generic message for UNKNOWN', () => {
      const err = new ApiError('unknown', 'UNKNOWN');
      expect(err.getUserMessage()).toContain('unexpected error');
    });
  });

  // ========== toJSON ==========
  describe('toJSON', () => {
    it('includes all required fields', () => {
      const err = new ApiError('test error', 'NOT_FOUND', { statusCode: 404 });
      const json = err.toJSON();
      expect(json).toMatchObject({
        name: 'ApiError',
        message: 'test error',
        code: 'NOT_FOUND',
        statusCode: 404,
        isRetryable: false,
      });
    });
  });

  // ========== isApiError ==========
  describe('isApiError', () => {
    it('returns true for ApiError instances', () => {
      expect(isApiError(new ApiError('test'))).toBe(true);
    });

    it('returns false for plain Error', () => {
      expect(isApiError(new Error('test'))).toBe(false);
    });

    it('returns false for null', () => {
      expect(isApiError(null)).toBe(false);
    });

    it('returns false for string', () => {
      expect(isApiError('error')).toBe(false);
    });
  });

  // ========== wrapError ==========
  describe('wrapError', () => {
    it('returns ApiError as-is', () => {
      const original = new ApiError('original');
      expect(wrapError(original)).toBe(original);
    });

    it('wraps plain Error as ApiError', () => {
      const wrapped = wrapError(new Error('plain error'));
      expect(wrapped).toBeInstanceOf(ApiError);
      expect(wrapped.message).toBe('plain error');
      expect(wrapped.code).toBe('UNKNOWN');
    });

    it('wraps Error with code via fromSupabase path', () => {
      const err = Object.assign(new Error('db error'), { code: '23505' });
      const wrapped = wrapError(err);
      expect(wrapped.code).toBe('CONFLICT');
    });

    it('wraps string error', () => {
      const wrapped = wrapError('something broke');
      expect(wrapped).toBeInstanceOf(ApiError);
      expect(wrapped.message).toBe('something broke');
    });

    it('includes context in wrapped error', () => {
      const wrapped = wrapError(new Error('fail'), 'loading student');
      expect(wrapped.context?.operation).toBe('loading student');
    });
  });
});
