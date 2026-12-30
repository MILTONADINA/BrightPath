/**
 * Tests for error-handler.ts
 *
 * Tests ErrorHandler, isBrowserExtensionError, isContentScriptError,
 * shouldIgnoreError, safeLogError, setupGlobalErrorHandlers.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ---------- mocks ----------

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    error: vi.fn(),
    success: vi.fn(),
  }),
}));

vi.mock('@/lib/error-types', () => ({
  normalizeError: vi.fn((err: unknown) => {
    const e = new Error(
      err instanceof Error ? err.message : typeof err === 'string' ? err : 'Unknown error'
    ) as Error & { code?: string; type?: string };
    if (typeof err === 'object' && err !== null && 'code' in err) {
      e.code = String((err as Record<string, unknown>).code);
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
  setupGlobalErrorHandlers,
} from '@/lib/error-handler';

describe('error-handler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ========== isBrowserExtensionError ==========
  describe('isBrowserExtensionError', () => {
    it('returns false for null/undefined/non-object', () => {
      expect(isBrowserExtensionError(null)).toBe(false);
      expect(isBrowserExtensionError(undefined)).toBe(false);
      expect(isBrowserExtensionError('string')).toBe(false);
      expect(isBrowserExtensionError(42)).toBe(false);
    });

    it('returns true for chrome-extension error string', () => {
      const err = new Error('chrome-extension://abc/content.js failed');
      expect(isBrowserExtensionError(err)).toBe(true);
    });

    it('returns true for moz-extension error string', () => {
      const err = new Error('moz-extension://xyz/script.js');
      expect(isBrowserExtensionError(err)).toBe(true);
    });

    it('returns true for safari-extension in stack', () => {
      const err = new Error('Some error');
      err.stack = 'Error\n    at safari-extension://abc/popup.js:10';
      expect(isBrowserExtensionError(err)).toBe(true);
    });

    it('returns false for normal errors', () => {
      const err = new Error('Some normal error');
      expect(isBrowserExtensionError(err)).toBe(false);
    });
  });

  // ========== isContentScriptError ==========
  describe('isContentScriptError', () => {
    it('returns false for null/non-object', () => {
      expect(isContentScriptError(null)).toBe(false);
      expect(isContentScriptError('abc')).toBe(false);
    });

    it('returns true for contentScript in message', () => {
      const err = new Error('contentScript injection failed');
      expect(isContentScriptError(err)).toBe(true);
    });

    it('returns true for content-script in stack', () => {
      const err = new Error('fail');
      err.stack = 'at content-script.js:5';
      expect(isContentScriptError(err)).toBe(true);
    });

    it('returns false for normal error', () => {
      expect(isContentScriptError(new Error('normal'))).toBe(false);
    });
  });

  // ========== shouldIgnoreError ==========
  describe('shouldIgnoreError', () => {
    it('ignores browser extension errors', () => {
      expect(shouldIgnoreError(new Error('chrome-extension://abc'))).toBe(true);
    });

    it('ignores content script errors', () => {
      expect(shouldIgnoreError(new Error('contentScript failed'))).toBe(true);
    });

    it('ignores ResizeObserver loop errors', () => {
      expect(shouldIgnoreError(new Error('ResizeObserver loop limit exceeded'))).toBe(true);
    });

    it('ignores ZodError by name', () => {
      const err = new Error('validation');
      err.name = 'ZodError';
      expect(shouldIgnoreError(err)).toBe(true);
    });

    it('ignores errors with issues property (ZodError shape)', () => {
      const err = { message: 'validation', issues: [{ code: 'invalid' }] };
      expect(shouldIgnoreError(err)).toBe(true);
    });

    it('does not ignore normal errors', () => {
      expect(shouldIgnoreError(new Error('real error'))).toBe(false);
    });
  });

  // ========== ErrorHandler.handleAndNotify ==========
  describe('ErrorHandler.handleAndNotify', () => {
    it('shows toast with custom message', async () => {
      const result = await ErrorHandler.handleAndNotify(
        new Error('test'),
        'TestCtx',
        'Custom message'
      );
      expect(toast.error).toHaveBeenCalledWith('Custom message');
      expect(result).toBeDefined();
      expect(result.type).toBeDefined();
    });

    it('converts network errors to user-friendly messages', async () => {
      const err = { message: 'fetch failed', status: 500 };
      await ErrorHandler.handleAndNotify(err);
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining("couldn't connect")
      );
    });

    it('converts auth errors to user-friendly messages', async () => {
      const err = { message: 'unauthorized access', status: 401 };
      await ErrorHandler.handleAndNotify(err);
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('session has expired')
      );
    });

    it('converts permission errors to user-friendly messages', async () => {
      const err = { message: 'forbidden resource', status: 403 };
      await ErrorHandler.handleAndNotify(err);
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining("don't have permission")
      );
    });

    it('converts database errors to user-friendly messages', async () => {
      await ErrorHandler.handleAndNotify(new Error('PGRST error occurred'));
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Something went wrong')
      );
    });

    it('converts validation constraint errors', async () => {
      const err = { message: 'constraint violation', field: 'email', constraint: 'unique' };
      await ErrorHandler.handleAndNotify(err);
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('check your input')
      );
    });

    it('converts payment failed errors', async () => {
      await ErrorHandler.handleAndNotify(new Error('payment failed'));
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining("payment couldn't be completed")
      );
    });

    it('keeps quota messages as-is', async () => {
      await ErrorHandler.handleAndNotify(new Error('quota exceeded'));
      expect(toast.error).toHaveBeenCalledWith('quota exceeded');
    });
  });

  // ========== ErrorHandler.isType ==========
  describe('ErrorHandler.isType', () => {
    it('returns true when type matches', () => {
      const err = { message: 'test', name: 'Error', type: 'auth' } as any;
      expect(ErrorHandler.isType(err, 'auth')).toBe(true);
    });

    it('returns false when type does not match', () => {
      const err = { message: 'test', name: 'Error', type: 'network' } as any;
      expect(ErrorHandler.isType(err, 'auth')).toBe(false);
    });
  });

  // ========== safeLogError ==========
  describe('safeLogError', () => {
    it('silently ignores browser extension errors', async () => {
      expect(() => safeLogError(new Error('chrome-extension://abc'), 'TestContext')).not.toThrow();
      await vi.dynamicImportSettled();
      await Promise.resolve();
      expect(prodConsole.error).not.toHaveBeenCalled();
    });

    it('logs real errors via production logger', async () => {
      const error = new Error('real error');
      safeLogError(error, 'TestContext');
      await vi.waitFor(() => expect(prodConsole.error).toHaveBeenCalledWith('[TestContext]', error));
      expect(prodConsole.error).toHaveBeenCalledTimes(1);
    });
  });

  // ========== setupGlobalErrorHandlers ==========
  describe('setupGlobalErrorHandlers', () => {
    let addEventListenerSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      addEventListenerSpy = vi.spyOn(window, 'addEventListener').mockImplementation(() => {});
    });

    afterEach(() => {
      addEventListenerSpy.mockRestore();
    });

    it('registers event listeners for unhandledrejection and error', async () => {
      // The module keeps a process-wide guard, so register through a fresh module instance.
      vi.resetModules();
      const fresh = await import('@/lib/error-handler');
      fresh.setupGlobalErrorHandlers();
      const calls: unknown[][] = addEventListenerSpy.mock.calls;
      expect(calls.map((call) => call[0])).toEqual(['unhandledrejection', 'error']);
      for (const call of calls) {
        expect(typeof call[1]).toBe('function');
        expect(call[2]).toBe(true);
      }

      const onRejection = calls[0][1] as (event: { reason: unknown; preventDefault: () => void }) => void;
      const extension = { reason: new Error('chrome-extension://abc failed'), preventDefault: vi.fn() };
      onRejection(extension);
      expect(extension.preventDefault).toHaveBeenCalledTimes(1);
      const real = { reason: new Error('real failure'), preventDefault: vi.fn() };
      onRejection(real);
      expect(real.preventDefault).not.toHaveBeenCalled();
    });

    it('is idempotent - calling twice does not double-register', () => {
      setupGlobalErrorHandlers();
      const callCount1 = addEventListenerSpy.mock.calls.length;
      setupGlobalErrorHandlers();
      const callCount2 = addEventListenerSpy.mock.calls.length;
      // Second call should not add more listeners
      expect(callCount2).toBe(callCount1);
    });
  });
});
