// INV-SEC-047: must stay the FIRST import. It retires the removed legacy
// service-worker.js before any other module (App, CSS, ...) is evaluated.
import "./retire-legacy-sw";
import React from "react";
import { createRoot } from "react-dom/client";

// CRITICAL: Set this flag IMMEDIATELY after React import to unblock the proxy in index.html
// The proxy in index.html waits for this flag before allowing React API calls
// Without this, the app shows a blank page with "React.createElement not available after 2000ms"
declare global {
  interface Window {
    __REACT_LOADED__?: boolean;
  }
}
window.__REACT_LOADED__ = true;

import "./index.css";
import App from "./App.tsx";
import { setupGlobalErrorHandlers } from "./lib/error-handler/filters";
import { purgeLegacyOfflineQueueData } from "./lib/offline/offline-purge";

// Setup global error handlers to suppress browser extension errors
// Must be called before any other code runs
try {
  setupGlobalErrorHandlers();

} catch (err) {
  // Silently fail if error handler setup fails (shouldn't happen)
  // Only log in dev to avoid console noise
  if (import.meta.env.DEV) {
    import("@/lib/production-logger")
      .then(({ prodConsole }) => {
        prodConsole.warn("Failed to setup global error handlers:", err);
      })
      .catch((e) => {
        void e;
      });
  }
}

// SECURITY: Polyfill for crypto.randomUUID using cryptographically secure random values
// Uses crypto.getRandomValues() instead of Math.random() for proper security
if (typeof crypto.randomUUID === "undefined") {
  crypto.randomUUID = function () {
    // Use crypto.getRandomValues for cryptographically secure randomness
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);

    // Set version (4) and variant bits per RFC 4122
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // Version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // Variant 10

    // Convert to UUID string format
    const hex = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(
      12,
      16
    )}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  };
}

// Optional monitoring SDKs are large. Do not download them when the matching
// deployment key is absent; their own initializers retain the final guard.
if (import.meta.env.VITE_SENTRY_DSN) {
  import("./lib/monitoring/sentry").then(({ initSentry }) => initSentry()).catch(() => {
    // Sentry init failure must never crash the app
  });
}

if (import.meta.env.VITE_POSTHOG_KEY) {
  import("./lib/posthog").then(({ initPostHog }) => initPostHog()).catch(() => {
    // PostHog init failure must never crash the app
  });
}

// Initialize Core Web Vitals monitoring
if (import.meta.env.PROD || import.meta.env.VITE_ENABLE_WEB_VITALS === "true") {
  import("./lib/web-vitals-reporting").then(({ initWebVitals }) => {
    initWebVitals();
  }).catch(() => {
    // Web-vitals reporting failure must never crash the app
  });
}

// LB-18 (FIRST_SCHOOL_PORTAL_V1 section 6): the portal is online-only and has no
// service worker. Every load unregisters any worker an older build left behind
// and deletes the offline-queue data that build stored. Neither step blocks start-up.
void purgeLegacyOfflineQueueData();
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations: readonly ServiceWorkerRegistration[]) => {
      for (const registration of registrations) {
        registration.unregister().catch((error: unknown) => {
          if (import.meta.env.DEV) {
            import("@/lib/production-logger")
              .then(({ prodConsole }) => {
                prodConsole.warn("Service Worker unregistration failed:", error);
              })
              .catch(() => {});
          }
        });
      }
    })
    .catch((error: unknown) => {
      if (import.meta.env.DEV) {
        import("@/lib/production-logger")
          .then(({ prodConsole }) => {
            prodConsole.warn("Failed to get service worker registrations:", error);
          })
          .catch(() => {});
      }
    });
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
