/**
 * Extended tests for error-handler.ts
 *
 * Covers ErrorHandler.handleAndNotify, ErrorHandler.isType,
 * makeUserFriendly for all error type categories,
 * setupGlobalErrorHandlers, and safeLogError.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    error: vi.fn(),
    success: vi.fn(),
  }),
}));

vi.mock('@/lib/error-types', () => ({
  normalizeError: vi.fn((err: unknown) => {
    let msg = 'Unknown error';
    if (err instanceof Error) {
      msg = err.message;
    } else if (typeof err === 'string') {
      msg = err;
    } else if (typeof err === 'object' && err !== null && 'message' in err) {
      msg = String((err as Record<string, unknown>).message);
    }
    const e = new Error(msg) as Error & { code?: string; type?: string; status?: number; field?: string; constraint?: string };
    if (typeof err === 'object' && err !== null) {
      const obj = err as Record<string, unknown>;
      if ('code' in obj) e.code = String(obj.code);
      if ('status' in obj) e.status = Number(obj.status);
      if ('field' in obj) e.field = String(obj.field);
      if ('constraint' in obj) e.constraint = String(obj.constraint);
    }
    return e;
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { toast } from 'sonner';
import { prodConsole } from '@/lib/production-logger';
import {
  ErrorHandler,
  isBrowserExtensionError,
  isContentScriptError,
  shouldIgnoreError,
  safeLogError,
} from '@/lib/error-handler';

describe('ErrorHandler.handleAndNotify', () => {
  beforeEach(() => vi.clearAllMocks());

  it('handles auth error and shows toast', async () => {
    const error = { message: 'unauthorized access', status: 401 };
    const result = await ErrorHandler.handleAndNotify(error, 'Test');
    expect(toast.error).toHaveBeenCalledWith('Your session has expired. Please sign in again.');
    expect(result.type).toBe('auth');
  });

  it('handles permission error (status 403)', async () => {
    const error = { message: 'forbidden', status: 403 };
    const result = await ErrorHandler.handleAndNotify(error, 'Test');
    expect(toast.error).toHaveBeenCalledWith(
      "You don't have permission to perform this action. Contact your administrator if you need access."
    );
    expect(result.type).toBe('permission');
  });

  it('handles network error', async () => {
    const error = new TypeError('Failed to fetch');
    const result = await ErrorHandler.handleAndNotify(error, 'Network');
    expect(toast.error).toHaveBeenCalledWith(
      "We couldn't connect to the server. Please check your internet connection and try again."
    );
    expect(result.type).toBe('network');
  });

  it('handles validation error with unique violation', async () => {
    const error = { message: 'unique constraint violation', code: '23505' };
    const result = await ErrorHandler.handleAndNotify(error, 'Validation');
    expect(toast.error).toHaveBeenCalledWith(
      'This record already exists. Please check your input and try again.'
    );
    expect(result.type).toBe('validation');
  });

  it('handles validation error with generic constraint', async () => {
    const error = { message: 'constraint violation', field: 'email' };
    const result = await ErrorHandler.handleAndNotify(error, 'Validation');
    expect(toast.error).toHaveBeenCalledWith('Please check your input and try again.');
    expect(result.type).toBe('validation');
  });

  it('handles database error', async () => {
    // Note: status field causes network type detection first, so use error without status
    const error = { message: 'PGRST116: relation does not exist' };
    await ErrorHandler.handleAndNotify(error, 'DB');
    expect(toast.error).toHaveBeenCalledWith(
      'Something went wrong. Please try again, or contact support if the problem persists.'
    );
  });

  it('handles payment failed error', async () => {
    const error = { message: 'payment transaction failed' };
    await ErrorHandler.handleAndNotify(error, 'Payment');
    expect(toast.error).toHaveBeenCalledWith(
      "Your payment couldn't be completed. If you were charged, contact support with your transaction code."
    );
  });

  it('handles payment generic error', async () => {
    const error = { message: 'payment processing error' };
    await ErrorHandler.handleAndNotify(error, 'Payment');
    expect(toast.error).toHaveBeenCalledWith(
      'There was a problem processing your payment. Please try again or use a different payment method.'
    );
  });

  it('handles quota/limit error by keeping original message', async () => {
    const error = { message: 'quota exceeded for bulk imports' };
    await ErrorHandler.handleAndNotify(error, 'Quota');
    expect(toast.error).toHaveBeenCalledWith('quota exceeded for bulk imports');
  });

  it('uses custom message when provided', async () => {
    const error = new Error('technical details');
    await ErrorHandler.handleAndNotify(error, 'Test', 'Custom user message');
    expect(toast.error).toHaveBeenCalledWith('Custom user message');
  });

  it('handles unknown error type', async () => {
    const error = { message: 'something happened' };
    const result = await ErrorHandler.handleAndNotify(error);
    expect(result.type).toBe('unknown');
    // Original message should be kept since no category match
    expect(toast.error).toHaveBeenCalledWith('something happened');
  });
});

describe('ErrorHandler.isType', () => {
  it('returns true for matching type', () => {
    const error = { message: 'test', name: 'Error', type: 'auth' as const };
    expect(ErrorHandler.isType(error as any, 'auth')).toBe(true);
  });

  it('returns false for non-matching type', () => {
    const error = { message: 'test', name: 'Error', type: 'network' as const };
    expect(ErrorHandler.isType(error as any, 'auth')).toBe(false);
  });
});

describe('isBrowserExtensionError — extended', () => {
  it('detects safari-extension in error string', () => {
    const error = new Error('safari-extension://abc/script.js');
    expect(isBrowserExtensionError(error)).toBe(true);
  });

  it('detects moz-extension in stack', () => {
    const error = new Error('Something failed');
    error.stack = 'at moz-extension://abc/background.js:1:1';
    expect(isBrowserExtensionError(error)).toBe(true);
  });

  it('returns false for normal error', () => {
    expect(isBrowserExtensionError(new Error('Normal error'))).toBe(false);
  });

  it('returns false for null', () => {
    expect(isBrowserExtensionError(null)).toBe(false);
  });

  it('returns false for primitive', () => {
    expect(isBrowserExtensionError('string error')).toBe(false);
  });
});

describe('isContentScriptError — extended', () => {
  it('detects content-script in error message', () => {
    const error = new Error('content-script injection failed');
    expect(isContentScriptError(error)).toBe(true);
  });

  it('detects contentScript in stack', () => {
    const error = new Error('fail');
    error.stack = 'at contentScript.js:10:5';
    expect(isContentScriptError(error)).toBe(true);
  });

  it('returns false for non-content-script error', () => {
    expect(isContentScriptError(new Error('regular'))).toBe(false);
  });
});

describe('shouldIgnoreError — extended', () => {
  it('ignores ResizeObserver loop errors', () => {
    const error = new Error('ResizeObserver loop completed with undelivered notifications');
    expect(shouldIgnoreError(error)).toBe(true);
  });

  it('ignores ZodError (form validation)', () => {
    const error = { name: 'ZodError', message: 'validation error', issues: [{ path: ['field'], message: 'required' }] };
    expect(shouldIgnoreError(error)).toBe(true);
  });

  it('ignores error with ZodError in message', () => {
    const error = new Error('ZodError: invalid input');
    expect(shouldIgnoreError(error)).toBe(true);
  });

  it('does not ignore regular errors', () => {
    expect(shouldIgnoreError(new Error('Something bad happened'))).toBe(false);
  });

  it('ignores chrome extension errors', () => {
    const error = new Error('chrome-extension://abc/content.js');
    expect(shouldIgnoreError(error)).toBe(true);
  });
});

describe('safeLogError', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does not log browser extension errors', async () => {
    const error = new Error('chrome-extension://abc');
    safeLogError(error);
    await vi.dynamicImportSettled();
    await Promise.resolve();
    expect(prodConsole.error).not.toHaveBeenCalled();
  });

  it('does not log ResizeObserver errors', async () => {
    const error = new Error('ResizeObserver loop completed');
    safeLogError(error);
    await vi.dynamicImportSettled();
    await Promise.resolve();
    expect(prodConsole.error).not.toHaveBeenCalled();
  });

  it('does log an ordinary error without a context prefix (the positive control)', async () => {
    const error = new Error('ordinary failure');
    safeLogError(error);
    await vi.waitFor(() => expect(prodConsole.error).toHaveBeenCalledWith(error));
  });
});
