/**
 * Progressive Web App (PWA) Setup
 * Registers service worker and handles offline functionality
 */

export function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    // CRITICAL: Disable service worker in preview/dev to prevent blank screens from stale caches
    const host = window.location.hostname;
    // Disable SW on Vercel preview deployments and dev environments
    const isPreview = /lovable/i.test(host) ||
                     host.endsWith('.lovableproject.com') ||
                     host.endsWith('.vercel.app') ||
                     host === 'localhost' ||
                     import.meta.env.DEV;

    // Emergency kill switch: add ?sw=off once, or set localStorage 'sw:disable' = '1'
    const params = new URLSearchParams(window.location.search);
    const swParam = params.get('sw');
    if (swParam === 'off') {
      localStorage.setItem('sw:disable', '1');
    } else if (swParam === 'on') {
      localStorage.removeItem('sw:disable');
    }
    const killSwitch = localStorage.getItem('sw:disable') === '1';

    if (isPreview || killSwitch) {
      // Unregister any existing service workers
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => {
          registration.unregister();
        });
      });

      // Clear all caches
      caches.keys().then((cacheNames) => {
        cacheNames.forEach((cacheName) => {
          caches.delete(cacheName);
        });
      });

      // Force a one-time reload to ensure fresh assets after SW removal
      const alreadyReloaded = sessionStorage.getItem('sw_fix_reloaded');
      if (!alreadyReloaded) {
        sessionStorage.setItem('sw_fix_reloaded', '1');
        setTimeout(() => window.location.replace(window.location.pathname), 150);
      }

      return;
    }

    window.addEventListener("load", async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
        });

        // Check for updates
        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener("statechange", () => {
              if (
                newWorker.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                // New version available - reload automatically in production
                // User can dismiss by not reloading (they'll get the update on next page load)
                newWorker.postMessage({ type: "SKIP_WAITING" });
                // Small delay to ensure message is processed
                setTimeout(() => {
                  window.location.reload();
                }, 100);
              }
            });
          }
        });

        // Request notification permission
        if ("Notification" in window && Notification.permission === "default") {
          await Notification.requestPermission();
        }
      } catch (error) {
        // Service Worker registration failed
      }
    });
  }
}

/**
 * Check if app is running as PWA
 */
export function isPWA(): boolean {
  interface NavigatorStandalone extends Navigator {
    standalone?: boolean;
  }

  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as NavigatorStandalone).standalone === true ||
    document.referrer.includes("android-app://")
  );
}

/**
 * Show install prompt for PWA
 */
export function setupInstallPrompt() {
  let deferredPrompt: unknown = null;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;

    // Show custom install button/banner
    const installBanner = document.getElementById("pwa-install-banner");
    if (installBanner) {
      installBanner.style.display = "block";
    }
  });

  // Handle install button click
  const installButton = document.getElementById("pwa-install-button");
  if (installButton) {
    installButton.addEventListener("click", async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;

        // Hide banner
        const installBanner = document.getElementById("pwa-install-banner");
        if (installBanner) {
          installBanner.style.display = "none";
        }
      }
    });
  }

  // Track installation
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
  });
}

/**
 * Request notification permission
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) {
    return false;
  }

  if (Notification.permission === "granted") {
    return true;
  }

  if (Notification.permission !== "denied") {
    const permission = await Notification.requestPermission();
    return permission === "granted";
  }

  return false;
}

/**
 * Show local notification
 */
export async function showNotification(
  title: string,
  options?: NotificationOptions
) {
  if (await requestNotificationPermission()) {
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(title, {
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      ...options,
    });
  }
}

/**
 * Check online status
 */
export function isOnline(): boolean {
  return navigator.onLine;
}

/**
 * Setup online/offline event listeners
 */
export function setupOnlineStatusListeners(
  onOnline?: () => void,
  onOffline?: () => void
) {
  window.addEventListener("online", () => {
    onOnline?.();
  });

  window.addEventListener("offline", () => {
    onOffline?.();
  });
}
