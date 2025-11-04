/**
 * Sentry error tracking integration
 * Initializes only in production with DSN configured
 */

import * as Sentry from "@sentry/react";

if (import.meta.env.PROD && import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.VITE_ENV || "production",
    tracesSampleRate: 0.1,
    integrations: [
      Sentry.browserTracingIntegration({
        // Track navigation performance
        enableLongTask: true,
        enableInp: true, // Track INP (replaces FID)
      }),
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
      }),
      // Web Vitals integration for better performance tracking
      Sentry.webVitalsIntegration({
        route: '/',
      }),
    ],
    replaysSessionSampleRate: 0.01,
    replaysOnErrorSampleRate: 1.0,
    // Release tracking for better error correlation
    release: import.meta.env.VITE_APP_VERSION || undefined,
    // Performance monitoring
    enableTracing: true,
    beforeSend(event) {
      // Redact sensitive data
      if (event.request?.cookies) {
        delete event.request.cookies;
      }
      if (event.request?.headers) {
        delete event.request.headers['Authorization'];
        delete event.request.headers['Cookie'];
      }
      return event;
    },
    // Filter out noise
    ignoreErrors: [
      // Browser extensions
      'ResizeObserver loop limit exceeded',
      'Non-Error promise rejection captured',
      // Network errors that are expected
      'NetworkError',
      'Failed to fetch',
    ],
  });
}

export { Sentry };
