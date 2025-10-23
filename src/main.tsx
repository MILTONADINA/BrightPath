import React from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import "./lib/sentry"; // Initialize error tracking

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
    const url = import.meta.env.VITE_SUPABASE_URL;
    const anon = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

    if (!url || !anon) {
      const missing = [
        !url ? 'VITE_SUPABASE_URL' : null,
        !anon ? 'VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY)' : null,
      ].filter(Boolean).join(', ');

      const root = document.getElementById('root');
      if (root) {
        root.innerHTML = `
          <main style="font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif; padding: 24px; max-width: 720px; margin: 10vh auto; line-height: 1.6;">
            <h1 style="font-size: 22px; margin: 0 0 12px;">Configuration required</h1>
            <p style="margin: 0 0 8px;">Missing environment variables:</p>
            <pre style="background: #f6f8fa; padding: 12px; border-radius: 8px;">${missing}</pre>
            <p style="margin: 12px 0 0;">Set these in your hosting environment (Preview & Production) and redeploy.</p>
          </main>
        `;
      }
      console.error('[Startup] Missing environment variables:', { urlPresent: !!url, anonPresent: !!anon });
      return;
    }

    const { default: App } = await import('./App.tsx');
    createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  } catch (e) {
    const root = document.getElementById('root');
    if (root) {
      root.innerHTML = `<pre style="white-space: pre-wrap; padding: 16px; color: #b00020; background: #fff0f0; border-radius: 8px;">Startup error: ${String((e as Error)?.message || e)}</pre>`;
    }
    console.error('Startup error', e);
  }
};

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
