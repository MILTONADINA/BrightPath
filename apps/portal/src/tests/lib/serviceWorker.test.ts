/**
 * Tests for lib/serviceWorker.ts
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn(), info: vi.fn() },
}));

// Reset module between tests to get a fresh internal state (swRegistered, listeners)
describe('serviceWorker', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  // ── getOnlineStatus ──────────────────────────────────────────────────────

  describe('getOnlineStatus', () => {
    it('reflects navigator.onLine (true by default in jsdom)', async () => {
      const { getOnlineStatus } = await import('@/lib/serviceWorker');
      expect(getOnlineStatus()).toBe(true);
    });
  });

  // ── subscribeToOnlineStatus ───────────────────────────────────────────────

  describe('subscribeToOnlineStatus', () => {
    it('returns an unsubscribe function', async () => {
      const { subscribeToOnlineStatus } = await import('@/lib/serviceWorker');
      const cb = vi.fn();
      const unsub = subscribeToOnlineStatus(cb);
      expect(typeof unsub).toBe('function');
      unsub();
    });

    it('callback is called when online status changes', async () => {
      const { subscribeToOnlineStatus, registerServiceWorker } = await import('@/lib/serviceWorker');
      const cb = vi.fn();
      subscribeToOnlineStatus(cb);
      registerServiceWorker({});

      window.dispatchEvent(new Event('offline'));
      expect(cb).toHaveBeenCalledWith(false);

      window.dispatchEvent(new Event('online'));
      expect(cb).toHaveBeenCalledWith(true);
    });

    it('unsubscribe removes the listener', async () => {
      const { subscribeToOnlineStatus, registerServiceWorker } = await import('@/lib/serviceWorker');
      const cb = vi.fn();
      const unsub = subscribeToOnlineStatus(cb);
      registerServiceWorker({});
      unsub();

      window.dispatchEvent(new Event('offline'));
      expect(cb).not.toHaveBeenCalled();
    });
  });

  // ── registerServiceWorker ─────────────────────────────────────────────────

  describe('registerServiceWorker', () => {
    it('calls onOffline config when offline event fires', async () => {
      const { registerServiceWorker } = await import('@/lib/serviceWorker');
      const onOffline = vi.fn();
      registerServiceWorker({ onOffline });
      window.dispatchEvent(new Event('offline'));
      expect(onOffline).toHaveBeenCalled();
    });

    it('calls onOnline config when online event fires', async () => {
      const { registerServiceWorker } = await import('@/lib/serviceWorker');
      const onOnline = vi.fn();
      registerServiceWorker({ onOnline });
      window.dispatchEvent(new Event('online'));
      expect(onOnline).toHaveBeenCalled();
    });

    it('is idempotent — calling twice does not register listeners twice', async () => {
      const { registerServiceWorker } = await import('@/lib/serviceWorker');
      const onOffline = vi.fn();
      registerServiceWorker({ onOffline });
      registerServiceWorker({ onOffline }); // second call should be no-op
      window.dispatchEvent(new Event('offline'));
      expect(onOffline).toHaveBeenCalledTimes(1);
    });

    it('does not throw when called with empty config', async () => {
      const { registerServiceWorker } = await import('@/lib/serviceWorker');
      expect(() => registerServiceWorker({})).not.toThrow();
    });
  });

  // ── activateWaitingServiceWorker ─────────────────────────────────────────

  describe('activateWaitingServiceWorker', () => {
    it('activates a replacement worker that is already waiting', async () => {
      const { activateWaitingServiceWorker } = await import('@/lib/serviceWorker');
      const waiting = { postMessage: vi.fn() } as unknown as ServiceWorker;
      const registration = new EventTarget() as ServiceWorkerRegistration;
      Object.defineProperty(registration, 'waiting', { get: () => waiting });

      activateWaitingServiceWorker(registration);

      expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    });

    it('activates a replacement once its installation completes', async () => {
      const { activateWaitingServiceWorker } = await import('@/lib/serviceWorker');
      const installing = new EventTarget() as ServiceWorker;
      const postMessage = vi.fn();
      Object.defineProperties(installing, {
        state: { value: 'installing', writable: true },
        postMessage: { value: postMessage },
      });
      const registration = new EventTarget() as ServiceWorkerRegistration;
      Object.defineProperties(registration, {
        installing: { get: () => installing },
        waiting: { get: () => null },
      });

      activateWaitingServiceWorker(registration);
      registration.dispatchEvent(new Event('updatefound'));
      Object.defineProperty(installing, 'state', { value: 'installed' });
      installing.dispatchEvent(new Event('statechange'));

      expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    });
  });

  // ── unregisterServiceWorker ───────────────────────────────────────────────

  describe('unregisterServiceWorker', () => {
    it('resolves to false when serviceWorker API is not available', async () => {
      const { unregisterServiceWorker } = await import('@/lib/serviceWorker');
      // jsdom does not implement navigator.serviceWorker
      const result = await unregisterServiceWorker();
      expect(result).toBe(false);
    });
  });

  // ── clearServiceWorkerCache ───────────────────────────────────────────────

  describe('clearServiceWorkerCache', () => {
    it('does not throw when no controller', async () => {
      const { clearServiceWorkerCache } = await import('@/lib/serviceWorker');
      expect(() => clearServiceWorkerCache()).not.toThrow();
    });
  });

  // ── skipWaiting ───────────────────────────────────────────────────────────

  describe('skipWaiting', () => {
    it('does not throw when no controller', async () => {
      const { skipWaiting } = await import('@/lib/serviceWorker');
      expect(() => skipWaiting()).not.toThrow();
    });
  });
});
