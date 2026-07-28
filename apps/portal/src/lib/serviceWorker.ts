/**
 * Service Worker Registration Utility
 *
 * NOTE: PWA install/update prompts are DISABLED. BrightPath now ships
 * native Flutter apps. The service worker is still registered (controlled
 * by main.tsx + VitePWA) for offline caching of the admin portal, but
 * this module no longer triggers any user-facing update or install UI.
 *
 * The online/offline status helpers are still active — they power the
 * OfflineIndicator component which remains useful for the web portal.
 */

import { prodConsole } from '@/lib/production-logger';

export interface ServiceWorkerConfig {
  onSuccess?: (registration: ServiceWorkerRegistration) => void;
  onUpdate?: (registration: ServiceWorkerRegistration) => void;
  onOffline?: () => void;
  onOnline?: () => void;
}

let isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
const listeners: Set<(online: boolean) => void> = new Set();
let swRegistered = false;

export function getOnlineStatus(): boolean {
  return isOnline;
}

export function subscribeToOnlineStatus(callback: (online: boolean) => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function notifyListeners() {
  listeners.forEach((callback) => callback(isOnline));
}

/**
 * registerServiceWorker — DISABLED (no-op).
 *
 * Service worker registration is handled centrally in main.tsx.
 * This function previously set up update-prompt callbacks; it is now
 * a no-op to prevent any residual callers from showing PWA prompts.
 * Online/offline listeners are still wired up below for the OfflineIndicator.
 */
export function registerServiceWorker(_config: ServiceWorkerConfig = {}): void {
  if (typeof window === 'undefined') return;

  // Idempotency guard: only register listeners once
  if (swRegistered) return;
  swRegistered = true;

  // Online/offline status listeners (still needed for OfflineIndicator)
  window.addEventListener('online', () => {
    isOnline = true;
    notifyListeners();
    _config.onOnline?.();
  });

  window.addEventListener('offline', () => {
    isOnline = false;
    notifyListeners();
    _config.onOffline?.();
  });

  // No service worker registration or update-prompt wiring here.
  // main.tsx handles SW registration; UpdateNotification is disabled.
}

/**
 * Activate a downloaded replacement worker without reloading the current page.
 *
 * We deliberately avoid an automatic reload: administrators may have an
 * in-flight form or unsynced offline work. The current document can finish
 * safely, while its next navigation is served by the newly activated worker.
 */
export function activateWaitingServiceWorker(
  registration: ServiceWorkerRegistration
): void {
  const activate = (worker: ServiceWorker | null) => {
    worker?.postMessage({ type: 'SKIP_WAITING' });
  };

  // A replacement may already be waiting when this page registers.
  activate(registration.waiting);

  registration.addEventListener('updatefound', () => {
    const installingWorker = registration.installing;
    if (!installingWorker) return;

    const onStateChange = () => {
      if (installingWorker.state !== 'installed') return;
      installingWorker.removeEventListener('statechange', onStateChange);
      activate(registration.waiting ?? installingWorker);
    };

    installingWorker.addEventListener('statechange', onStateChange);
  });
}

export function unregisterServiceWorker(): Promise<boolean> {
  if ('serviceWorker' in navigator) {
    return navigator.serviceWorker.ready
      .then((registration) => registration.unregister())
      .catch((error) => {
        prodConsole.error('[SW] Unregistration failed:', error);
        return false;
      });
  }
  return Promise.resolve(false);
}

export function clearServiceWorkerCache(): void {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHE' });
  }
}

export function skipWaiting(): void {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'SKIP_WAITING' });
  }
}
