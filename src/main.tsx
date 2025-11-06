// CRITICAL: React must be imported first and synchronously
import React from "react";
import { createRoot } from "react-dom/client";

import "./index.css";

// Ensure React is available globally IMMEDIATELY for any code that might access it
// This prevents "Cannot read properties of undefined (reading 'forwardRef')" errors
// This MUST execute synchronously before any other modules try to use React
if (typeof window !== 'undefined') {
  // Mark React as loaded immediately
  (window as any).__REACT_LOADED__ = true;

  // Expose React globally - this is CRITICAL for vendor-other and other chunks
  // CRITICAL: Replace any proxy with the real React object
  (window as any).React = React;
  (window as any).ReactDOM = { createRoot };
  
  // Ensure React.Children is properly set (some libraries try to set it)
  if (!React.Children) {
    // This shouldn't happen, but ensure it exists
    (React as any).Children = React.Children || {};
  }

  // Also expose commonly used React APIs that libraries might access at module init time
  (window as any).ReactForwardRef = React.forwardRef;
  (window as any).ReactUseState = React.useState;
  (window as any).ReactUseEffect = React.useEffect;
  (window as any).ReactUseCallback = React.useCallback;
  (window as any).ReactUseMemo = React.useMemo;
  (window as any).ReactUseRef = React.useRef;
  (window as any).ReactUseContext = React.useContext;
  (window as any).ReactCreateElement = React.createElement;
  (window as any).ReactFragment = React.Fragment;
  // CRITICAL: Expose React.Children to prevent "Cannot set properties of undefined (setting 'Children')" errors
  (window as any).ReactChildren = React.Children;
}
// Initialize Sentry in production
if (import.meta.env.PROD) {
  import("./lib/monitoring/sentry").then(({ initSentry }) => initSentry());
}

// CRITICAL: Handle Service Worker BEFORE React renders to prevent blank screens
// DISABLE service workers on Vercel completely to prevent blank screens
if ("serviceWorker" in navigator) {
  const host = window.location.hostname;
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
  if (isVercel || isPreview || killSwitch) {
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
  // Only do this if NOT on Vercel (Vercel already handled above)
  if (!isVercel && !isPreview && !killSwitch) {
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
