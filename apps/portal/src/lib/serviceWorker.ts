/**
 * Service Worker Registration Utility
 * Registers the PWA service worker for offline support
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

export function registerServiceWorker(config: ServiceWorkerConfig = {}): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    prodConsole.log('[SW] Service workers not supported');
    return;
  }

  // Idempotency guard: only register listeners once
  if (swRegistered) return;
  swRegistered = true;

  // Monitor online/offline status
  window.addEventListener('online', () => {
    prodConsole.log('[SW] App is online');
    isOnline = true;
    notifyListeners();
    config.onOnline?.();
  });

  window.addEventListener('offline', () => {
    prodConsole.log('[SW] App is offline');
    isOnline = false;
    notifyListeners();
    config.onOffline?.();
  });

  // Register service worker
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      });

      prodConsole.log('[SW] Service Worker registered:', registration.scope);

      // Check for updates
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed') {
              if (navigator.serviceWorker.controller) {
                // New update available
                prodConsole.log('[SW] New content available, refresh to update');
                config.onUpdate?.(registration);
              } else {
                // Content cached for offline use
                prodConsole.log('[SW] Content cached for offline use');
                config.onSuccess?.(registration);
              }
            }
          });
        }
      });

      // Handle controller change (when new SW takes over)
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        prodConsole.log('[SW] Controller changed');
      });

    } catch (error) {
      prodConsole.error('[SW] Registration failed:', error);
    }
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
