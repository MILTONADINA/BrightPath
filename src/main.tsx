import React from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
// Initialize Sentry in production
if (import.meta.env.PROD) {
  import("./lib/monitoring/sentry").then(({ initSentry }) => initSentry());
}

// CRITICAL: Handle Service Worker BEFORE React renders to prevent blank screens
if ("serviceWorker" in navigator) {
  const host = window.location.hostname;
  const isPreview = /lovable/i.test(host) || host.endsWith('.lovableproject.com') || host === 'localhost';

  // Emergency kill switch: ?sw=off or localStorage 'sw:disable' = '1'
  const params = new URLSearchParams(window.location.search);
  const swParam = params.get('sw');
  if (swParam === 'off') {
    localStorage.setItem('sw:disable', '1');
  } else if (swParam === 'on') {
    localStorage.removeItem('sw:disable');
  }
  const killSwitch = localStorage.getItem('sw:disable') === '1';

  if (isPreview || killSwitch) {
    // Unregister service workers and clear caches IMMEDIATELY
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => registration.unregister());
    });

    caches.keys().then((cacheNames) => {
      cacheNames.forEach((cacheName) => caches.delete(cacheName));
    });

    // Force reload once to get fresh content
    const alreadyReloaded = sessionStorage.getItem('sw_cleared');
    if (!alreadyReloaded) {
      sessionStorage.setItem('sw_cleared', '1');
      setTimeout(() => window.location.replace(window.location.pathname), 100);
    }
  }

  // Production safety: Clean up legacy service workers registered as /service-worker.js
  // This runs for everyone once and fixes blank screens caused by outdated SW on Vercel
  try {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      const alreadyMigrated = sessionStorage.getItem('sw_migrated') === '1';
      const legacyRegs = registrations.filter((r) => {
        const urls = [r.active?.scriptURL, r.waiting?.scriptURL, r.installing?.scriptURL].filter(Boolean) as string[];
        return urls.some((u) => u.endsWith('/service-worker.js'));
      });

      if (legacyRegs.length > 0 && !alreadyMigrated) {
        // Unregister all SWs and clear caches to be safe
        registrations.forEach((r) => r.unregister());
        caches.keys().then((names) => names.forEach((n) => caches.delete(n)));
        sessionStorage.setItem('sw_migrated', '1');
        setTimeout(() => window.location.reload(), 100);
      }
    });
  } catch (e) {
    // no-op
  }
}

const mountApp = async () => {
  try {
    // Startup logging removed per ESLint no-console rule

    // Validate critical environment variables (fails fast in production)
    const { validateCriticalEnvs } = await import('./lib/validate-critical-envs.ts');
    const validation = validateCriticalEnvs(import.meta.env.PROD);

    if (!validation.valid) {
      const { prodConsole } = await import('./lib/production-logger');
      prodConsole.error('[Startup] Environment validation failed:', {
        missing: validation.missing,
        errors: validation.errors,
        mode: import.meta.env.MODE,
        prod: import.meta.env.PROD,
      });

      // In production, validateCriticalEnvs already throws and shows error page
      // In development, we just log and return
      if (!import.meta.env.PROD) {
        document.title = 'Configuration Required';
        return;
      }
      // Production case: function already threw, this won't execute
      return;
    }

    // Startup logging removed per ESLint no-console rule

    const { default: App } = await import('./App.tsx');

    // Startup logging removed per ESLint no-console rule

    createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    // Startup logging removed per ESLint no-console rule
  } catch (e) {
    import('./lib/production-logger').then(({ prodConsole }) => {
      prodConsole.error('[Startup] Fatal error:', e);
      prodConsole.error('[Startup] Error stack:', (e as Error)?.stack);
    }).catch(() => {
      if (import.meta.env.DEV) {
        console.error('[Startup] Fatal error:', e);
        console.error('[Startup] Error stack:', (e as Error)?.stack);
      }
    });
    document.title = 'Startup Error';
  }
};

// Startup logging removed per ESLint no-console rule
mountApp();

// Production mount watchdog: if nothing rendered after a few seconds, try to recover
if (import.meta.env.PROD) {
  const rootEl = document.getElementById('root');
  setTimeout(() => {
    const empty = !rootEl || (rootEl.childElementCount ?? 0) === 0;
    const tried = sessionStorage.getItem('mount_recover') === '1';
    if (empty && !tried) {
      sessionStorage.setItem('mount_recover', '1');
      // Unregister all service workers and clear caches, then reload once with SW disabled
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
      }
      if (window.caches) {
        caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
      }
      const url = new URL(window.location.href);
      url.searchParams.set('sw', 'off');
      setTimeout(() => window.location.replace(url.toString()), 100);
    }
  }, 4000);
}
