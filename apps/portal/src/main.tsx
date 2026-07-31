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
import { setupGlobalErrorHandlers } from "./lib/error-handler";
import { validateEnv } from "./lib/env";
import { activateWaitingServiceWorker } from "./lib/serviceWorker";


// Validate environment variables at startup (CRITICAL)
// Must be called before any other code runs
// In test/CI environments, use soft validation to avoid blocking
try {
  const validationResult = validateEnv(import.meta.env.MODE !== "test");
  if (!validationResult.valid) {
    if (import.meta.env.MODE === "test") {
      // Production-optimized E2E bundles intentionally run without live
      // credentials. They still exercise generated assets and service workers.
    } else if (import.meta.env.PROD) {
      // In production, validation failures are fatal
      throw new Error("Environment validation failed");
    } else {
      // In development, log warning but continue
      import("@/lib/production-logger")
        .then(({ prodConsole }) => {
          prodConsole.warn("Environment validation warning:", validationResult);
        })
        .catch((e) => {
          void e;
        });
    }
  }
} catch (err) {
  // In production, this will show user-friendly error page
  // In development/test, log warning but continue
  if (import.meta.env.MODE === "test") {
    // Silently continue in test mode
  } else if (import.meta.env.DEV) {
    import("@/lib/production-logger")
      .then(({ prodConsole }) => {
        prodConsole.warn("Environment validation warning:", err);
      })
      .catch((e) => {
        void e;
      });
  }
  // Re-throw in production to prevent app from starting with invalid config
  if (import.meta.env.PROD && import.meta.env.MODE !== "test") {
    throw err;
  }
}

// Setup global error handlers to suppress browser extension errors
// Must be called before any other code runs
try {
  setupGlobalErrorHandlers();

  // Set up enhanced error reporting and monitoring
  import("@/lib/monitoring/errorReporting")
    .then(({ setupGlobalErrorReporting }) => {
      setupGlobalErrorReporting();
    })
    .catch((e) => {
      void e;
    });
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

// Initialize Sentry in production and in any non-development build (staging, preview, etc.)
// In development, initSentry() is a no-op unless VITE_SENTRY_FORCE_DEV=true
import("./lib/monitoring/sentry").then(({ initSentry }) => initSentry()).catch(() => {
  // Sentry init failure must never crash the app
});

// Initialize PostHog analytics (no-op if VITE_POSTHOG_KEY is not set)
import("./lib/posthog").then(({ initPostHog }) => initPostHog()).catch(() => {
  // PostHog init failure must never crash the app
});

// Initialize Core Web Vitals monitoring
if (import.meta.env.PROD || import.meta.env.VITE_ENABLE_WEB_VITALS === "true") {
  import("./lib/web-vitals-reporting").then(({ initWebVitals }) => {
    initWebVitals();
  });
}

// Centralized Service Worker handling
if ("serviceWorker" in navigator) {
  const pwaEnabled = import.meta.env.VITE_ENABLE_PWA === "true";
  const host = window.location.hostname;
  // Allow service worker in test environment (detected via URL parameter or localStorage flag)
  const urlParams = new URLSearchParams(window.location.search);
  const isTestEnvironment =
    urlParams.get("playwright") === "true" ||
    urlParams.get("test") === "true" ||
    localStorage.getItem("sw:test-mode") === "true";
  // Only disable in dev if PWA is explicitly enabled and not in test mode
  const isDevEnvironment =
    (/localhost|127\.0\.0\.1/.test(host) || import.meta.env.DEV) &&
    !isTestEnvironment &&
    !pwaEnabled;

  // Emergency kill switch via URL parameter or localStorage
  const params = new URLSearchParams(window.location.search);
  const swParam = params.get("sw");
  if (swParam === "off") localStorage.setItem("sw:disable", "1");
  if (swParam === "on") localStorage.removeItem("sw:disable");
  const killSwitch = localStorage.getItem("sw:disable") === "1";

  if (pwaEnabled && !isDevEnvironment && !killSwitch) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((registration) => {
          activateWaitingServiceWorker(registration);
          // Log registration success for debugging (especially in test environment)
          // console.log removed
          // Wait for service worker to be ready
          return navigator.serviceWorker.ready;
        })
        .then(() => {
            // console.log('Service Worker ready');
          })
        .catch((error: unknown) => {
          // Enhanced error logging for debugging (especially in test environment)
          if (isTestEnvironment || import.meta.env.DEV) {
            import("@/lib/production-logger").then(({ prodConsole: pc }) => pc.error("[SW] Service Worker registration failed:", error)).catch(() => {});
          }
          // Use production logger for service worker errors
          import("@/lib/production-logger")
            .then(({ prodConsole }) => {
              prodConsole.error("Service Worker registration failed:", error);
            })
            .catch((e) => {
              void e;
            });
        });
    });
  } else {
    // Unregister any existing service workers if PWA is disabled or in a dev environment
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations: readonly ServiceWorkerRegistration[]) => {
        for (const registration of registrations) {
          registration.unregister().catch((error: unknown) => {
            // Silently handle unregistration errors
            if (import.meta.env.DEV) {
              import("@/lib/production-logger")
                .then(({ prodConsole }) => {
                  prodConsole.warn(
                    "Service Worker unregistration failed:",
                    error
                  );
                })
                .catch(() => {});
            }
          });
        }
      })
      .catch((error) => {
        // Silently handle getRegistrations errors
        if (import.meta.env.DEV) {
          import("@/lib/production-logger")
            .then(({ prodConsole }) => {
              prodConsole.warn(
                "Failed to get service worker registrations:",
                error
              );
            })
            .catch(() => {});
        }
      });
  }
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
