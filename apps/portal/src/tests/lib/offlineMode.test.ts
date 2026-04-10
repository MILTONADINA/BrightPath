/**
 * Tests for src/lib/offlineMode.ts
 * isOffline, enableOfflineMode, disableOfflineMode,
 * handleSupabaseError, withOfflineHandling
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    warning: vi.fn(),
    success: vi.fn(),
  },
}));

// Mock production-logger (dynamic import inside the module)
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('offlineMode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();

    // Default: browser is online
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('window', {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      setInterval: vi.fn().mockReturnValue(1),
      clearInterval: vi.fn(),
    });

    // Stub fetch for connection-check
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));

    // Stub env vars so startConnectionCheck won't short-circuit
    vi.stubGlobal('import.meta', {
      env: {
        VITE_SUPABASE_URL: 'https://test.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'test-key',
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('isOffline / enableOfflineMode / disableOfflineMode', () => {
    it('starts in online state', async () => {
      const { isOffline } = await import('@/lib/offlineMode');
      expect(isOffline()).toBe(false);
    });

    it('enableOfflineMode sets isOffline to true', async () => {
      const { isOffline, enableOfflineMode } = await import('@/lib/offlineMode');
      enableOfflineMode();
      expect(isOffline()).toBe(true);
    });

    it('disableOfflineMode sets isOffline back to false', async () => {
      const { isOffline, enableOfflineMode, disableOfflineMode } = await import('@/lib/offlineMode');
      enableOfflineMode();
      disableOfflineMode();
      expect(isOffline()).toBe(false);
    });

    it('enableOfflineMode is idempotent (toast fires only once)', async () => {
      const { toast } = await import('sonner');
      const { enableOfflineMode } = await import('@/lib/offlineMode');

      enableOfflineMode();
      enableOfflineMode(); // second call — already offline, no extra toast

      expect(toast.warning).toHaveBeenCalledTimes(1);
    });

    it('disableOfflineMode shows success toast', async () => {
      const { toast } = await import('sonner');
      const { enableOfflineMode, disableOfflineMode } = await import('@/lib/offlineMode');

      enableOfflineMode();
      disableOfflineMode();

      expect(toast.success).toHaveBeenCalledWith(
        'Connection restored',
        expect.objectContaining({ description: 'All features are now available.' })
      );
    });

    it('disableOfflineMode is a no-op when already online', async () => {
      const { toast } = await import('sonner');
      const { disableOfflineMode } = await import('@/lib/offlineMode');

      // Already online — calling disable should not fire toast
      disableOfflineMode();
      expect(toast.success).not.toHaveBeenCalled();
    });
  });

  describe('handleSupabaseError', () => {
    it('returns false for falsy error', async () => {
      const { handleSupabaseError } = await import('@/lib/offlineMode');
      expect(handleSupabaseError(null)).toBe(false);
      expect(handleSupabaseError(undefined)).toBe(false);
    });

    it('enables offline mode and returns true when navigator.onLine is false', async () => {
      vi.stubGlobal('navigator', { onLine: false });
      const { handleSupabaseError, isOffline } = await import('@/lib/offlineMode');

      const result = handleSupabaseError(new Error('network'));
      expect(result).toBe(true);
      expect(isOffline()).toBe(true);
    });

    it('returns false for HTTP errors (not a true network failure)', async () => {
      vi.stubGlobal('navigator', { onLine: true });
      const { handleSupabaseError } = await import('@/lib/offlineMode');

      // 401/403/500-style errors — connection works, request failed
      const result = handleSupabaseError(new Error('Failed to fetch'));
      expect(result).toBe(false);
    });

    it('returns true for ECONNREFUSED error code', async () => {
      vi.stubGlobal('navigator', { onLine: true });
      const { handleSupabaseError, isOffline } = await import('@/lib/offlineMode');

      const err = Object.assign(new Error('connection refused'), { code: 'ECONNREFUSED' });
      const result = handleSupabaseError(err);
      expect(result).toBe(true);
      expect(isOffline()).toBe(true);
    });
  });

  describe('withOfflineHandling', () => {
    it('returns the function result on success', async () => {
      const { withOfflineHandling } = await import('@/lib/offlineMode');
      const fn = vi.fn().mockResolvedValue({ data: 'ok' });

      const result = await withOfflineHandling(fn);
      expect(result).toEqual({ data: 'ok' });
    });

    it('returns fallback value when offline error occurs', async () => {
      vi.stubGlobal('navigator', { onLine: false });
      const { withOfflineHandling } = await import('@/lib/offlineMode');

      const fn = vi.fn().mockRejectedValue(new Error('network'));
      const fallback = [{ id: 'cached' }];

      const result = await withOfflineHandling(fn, fallback);
      expect(result).toEqual(fallback);
    });

    it('rethrows error if no fallback provided and offline', async () => {
      vi.stubGlobal('navigator', { onLine: false });
      const { withOfflineHandling } = await import('@/lib/offlineMode');

      const err = new Error('no connection');
      const fn = vi.fn().mockRejectedValue(err);

      await expect(withOfflineHandling(fn)).rejects.toThrow('no connection');
    });

    it('rethrows non-offline errors even with fallback', async () => {
      vi.stubGlobal('navigator', { onLine: true });
      const { withOfflineHandling } = await import('@/lib/offlineMode');

      const err = new Error('server 500');
      const fn = vi.fn().mockRejectedValue(err);

      await expect(withOfflineHandling(fn, [])).rejects.toThrow('server 500');
    });
  });
});
