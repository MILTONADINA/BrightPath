import React from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import "./lib/sentry"; // Initialize error tracking

// Boot error overlay for pre-mount crashes
let bootErrorShown = false;
const showBootError = (error: string, detail?: string) => {
  if (bootErrorShown) return;
  bootErrorShown = true;
  
  const root = document.getElementById('root');
  if (root) {
    root.innerHTML = `
      <div style="
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        background: #fff; color: #1a1a1a;
        font-family: system-ui, -apple-system, sans-serif;
        display: flex; align-items: center; justify-content: center;
        padding: 24px; z-index: 9999;
      ">
        <div style="max-width: 600px; text-align: center;">
          <h1 style="font-size: 24px; margin: 0 0 16px; color: #d32f2f;">
            ⚠️ Startup Error
          </h1>
          <p style="font-size: 16px; margin: 0 0 12px; font-weight: 600;">
            ${error}
          </p>
          ${detail ? `<pre style="background: #f5f5f5; padding: 12px; border-radius: 8px; text-align: left; overflow-x: auto; font-size: 12px; margin: 16px 0;">${detail}</pre>` : ''}
          <p style="margin: 16px 0 0; font-size: 14px; color: #666;">
            Check the browser console for details.
          </p>
        </div>
      </div>
    `;
  }
};

window.onerror = (msg, source, line, col, error) => {
  console.error('[Boot Error]', { msg, source, line, col, error });
  showBootError('Module load error', String(msg));
  return false;
};

window.onunhandledrejection = (event) => {
  console.error('[Boot Rejection]', event.reason);
  showBootError('Unhandled promise rejection', String(event.reason?.message || event.reason));
};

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
    console.log('[Startup] Begin mount');
    
    const url = import.meta.env.VITE_SUPABASE_URL;
    const anon = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

    console.log('[Startup] Env check:', { 
      urlPresent: !!url, 
      anonPresent: !!anon,
      mode: import.meta.env.MODE,
      prod: import.meta.env.PROD 
    });

    if (!url || !anon) {
      const missing = [
        !url ? 'VITE_SUPABASE_URL' : null,
        !anon ? 'VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY)' : null,
      ].filter(Boolean).join(', ');

      console.error('[Startup] Missing environment variables:', missing);
      showBootError('Missing environment variables', missing + '\n\nSet these in your hosting environment and redeploy.');
      return;
    }

    console.log('[Startup] Loading App...');
    const { default: App } = await import('./App.tsx');
    
    console.log('[Startup] Mounting React...');
    createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
    
    console.log('[Startup] Mount complete');
    // Disable boot error overlay once app mounts successfully
    bootErrorShown = true;
  } catch (e) {
    const errorMsg = (e as Error)?.message || String(e);
    const errorStack = (e as Error)?.stack || '';
    
    console.error('[Startup] Fatal error:', e);
    showBootError('Failed to start application', errorMsg + (errorStack ? '\n\n' + errorStack : ''));
  }
};

console.log('[Startup] Script loaded');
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
