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
  // Disable SW on Vercel preview deployments and dev environments
  const isPreview = /lovable/i.test(host) ||
                   host.endsWith('.lovableproject.com') ||
                   host.endsWith('.vercel.app') ||
                   host === 'localhost' ||
                   import.meta.env.DEV;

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

    // Force reload once to get fresh content (only if not already reloaded)
    const alreadyReloaded = sessionStorage.getItem('sw_cleared') === '1';
    if (!alreadyReloaded) {
      sessionStorage.setItem('sw_cleared', '1');
      // Use replace instead of reload to avoid adding to history
      setTimeout(() => {
        const url = new URL(window.location.href);
        url.searchParams.set('sw', 'off');
        window.location.replace(url.toString());
      }, 100);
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
        // Only reload if we're not already in a reload loop
        const reloadCount = parseInt(sessionStorage.getItem('sw_reload_count') || '0', 10);
        if (reloadCount < 2) {
          sessionStorage.setItem('sw_reload_count', String(reloadCount + 1));
          setTimeout(() => {
            const url = new URL(window.location.href);
            url.searchParams.set('sw', 'off');
            window.location.replace(url.toString());
          }, 100);
        }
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

    // Show error page immediately, don't wait for async imports
    const root = document.getElementById('root');
    if (root) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error occurred';
      root.innerHTML = `
        <div style="
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          padding: 2rem;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          background: #f3f4f6;
          color: #1f2937;
        ">
          <div style="
            max-width: 600px;
            background: white;
            padding: 2rem;
            border-radius: 8px;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          ">
            <h1 style="color: #dc2626; margin-top: 0;">Application Error</h1>
            <p style="margin-bottom: 1rem;">
              The application failed to start. Please refresh the page or contact support if the problem persists.
            </p>
            <div style="
              background: #fef2f2;
              border-left: 4px solid #dc2626;
              padding: 1rem;
              margin: 1rem 0;
              border-radius: 4px;
              font-family: monospace;
              font-size: 0.875rem;
              word-break: break-word;
            ">
              ${errorMessage}
            </div>
            <button
              onclick="window.location.reload()"
              style="
                margin-top: 1rem;
                padding: 0.5rem 1rem;
                background: #2563eb;
                color: white;
                border: none;
                border-radius: 4px;
                cursor: pointer;
                font-size: 1rem;
              "
            >
              Refresh Page
            </button>
          </div>
        </div>
      `;
    }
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
