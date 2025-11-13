// CRITICAL: React must be imported first and synchronously
import React from "react";
import { createRoot } from "react-dom/client";

// Polyfill for crypto.randomUUID in insecure contexts
if (typeof crypto.randomUUID === 'undefined') {
  crypto.randomUUID = function() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };
}

import "./index.css";

// CRITICAL: React must be available globally BEFORE any chunks load
// This prevents ALL "Cannot read/set properties of undefined" errors
if (typeof window !== 'undefined') {
  // Get the proxy if it exists
  const previousReact = (window as unknown).React;

  // CRITICAL: Replace proxy with real React object
  // This ensures all chunks that loaded before this point now get the real React
  (window as unknown).React = React;
  (window as unknown).ReactDOM = { createRoot };

  // Ensure React.Children exists and is properly set
  // Some libraries try to set React.Children, so we ensure it's always available
  if (!React.Children) {
    (React as unknown).Children = {};
  }

  // If there was a proxy, sync any properties that were set on it
  if (previousReact && previousReact.__isProxy && typeof previousReact === 'object') {
    // Sync all properties from proxy storage
    if (previousReact._storage) {
      for (const key in previousReact._storage) {
        if (Object.prototype.hasOwnProperty.call(previousReact._storage, key) && key !== '__isProxy' && key !== '_storage') {
          try {
            (React as unknown)[key] = previousReact._storage[key];
          } catch(e) {
            // Ignore errors - some properties might be read-only
          }
        }
      }
    }
    // Ensure Children is set
    if (previousReact.Children && !React.Children) {
      (React as unknown).Children = previousReact.Children;
    }
  }

  // Mark React as loaded AFTER everything is set up
  (window as unknown).__REACT_LOADED__ = true;
}
// Initialize Sentry in production
if (import.meta.env.PROD) {
  import("./lib/monitoring/sentry").then(({ initSentry }) => initSentry());
}

// CRITICAL: Handle Service Worker BEFORE React renders to prevent blank screens
// DISABLE service workers on Vercel completely to prevent blank screens
if ("serviceWorker" in navigator) {
  const host = window.location.hostname;
  const pwaEnabled = import.meta.env.VITE_ENABLE_PWA === 'true';

  // Disable SW on Vercel (all deployments), preview, and dev environments
  const isVercel = host.endsWith('.vercel.app') || host.includes('vercel');
  const isPreview = /lovable/i.test(host) ||
                   host.endsWith('.lovableproject.com') ||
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

  // On Vercel or preview/dev, immediately unregister all service workers WITHOUT reloading
  // Also disable if the VITE_ENABLE_PWA flag is not explicitly 'true'
  if (isVercel || isPreview || killSwitch || !pwaEnabled) {
    // Unregister service workers and clear caches IMMEDIATELY (async, non-blocking)
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => registration.unregister());
    }).catch(() => {});

    caches.keys().then((cacheNames) => {
      cacheNames.forEach((cacheName) => caches.delete(cacheName));
    }).catch(() => {});

    // DO NOT reload on Vercel - just unregister and continue
    // This prevents blank screens from reload loops
  }

  // Production safety: Clean up legacy service workers registered as /service-worker.js
  // Only do this if PWA is enabled and not on a disabled host
  if (pwaEnabled && !isVercel && !isPreview && !killSwitch) {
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
}

const mountApp = async () => {
  try {
    // Apply Content Security Policy
    if (import.meta.env.PROD) {
      const { applyCSP } = await import('./lib/csp');
      applyCSP();
    }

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

// Production mount watchdog: if nothing rendered after a few seconds, show error
if (import.meta.env.PROD) {
  const rootEl = document.getElementById('root');
  setTimeout(() => {
    const empty = !rootEl || (rootEl.childElementCount ?? 0) === 0;
    const tried = sessionStorage.getItem('mount_recover') === '1';
    if (empty && !tried) {
      sessionStorage.setItem('mount_recover', '1');

      // Show error message instead of reloading (reloads cause blank screens)
      rootEl.innerHTML = `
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
            <h1 style="color: #dc2626; margin-top: 0;">Application Failed to Load</h1>
            <p style="margin-bottom: 1rem;">
              The application did not render after 4 seconds. This may be due to:
            </p>
            <ul style="margin-bottom: 1rem; padding-left: 1.5rem;">
              <li>Missing environment variables</li>
              <li>Network connectivity issues</li>
              <li>JavaScript errors preventing initialization</li>
            </ul>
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
              Reload Page
            </button>
            <p style="margin-top: 1rem; font-size: 0.875rem; color: #6b7280;">
              Check the browser console (F12) for detailed error messages.
            </p>
          </div>
        </div>
      `;
    }
  }, 4000);
}
