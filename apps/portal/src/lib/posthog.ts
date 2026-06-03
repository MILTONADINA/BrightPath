/**
 * PostHog Analytics Integration
 *
 * Provides product analytics via PostHog. Initializes lazily and
 * gracefully no-ops when the API key is absent (e.g. local dev).
 *
 * Environment variables:
 *   VITE_POSTHOG_KEY  — PostHog project API key (required for tracking)
 *   VITE_POSTHOG_HOST — PostHog ingest host (default: https://us.i.posthog.com)
 *   VITE_POSTHOG_DEBUG — Set to "true" to enable PostHog debug mode
 */

import posthog from 'posthog-js';

const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const POSTHOG_HOST = (import.meta.env.VITE_POSTHOG_HOST as string) || 'https://us.i.posthog.com';
const IS_DEV = import.meta.env.DEV;
const DEBUG = import.meta.env.VITE_POSTHOG_DEBUG === 'true';

let initialized = false;

/**
 * Initialize PostHog. Safe to call multiple times — subsequent calls are no-ops.
 * In development, PostHog is disabled unless VITE_POSTHOG_KEY is explicitly set.
 */
export function initPostHog(): void {
  if (initialized) return;

  if (!POSTHOG_KEY) {
    if (IS_DEV) {
      // Silent in dev — no key means no tracking, which is expected
    }
    return;
  }

  // In dev without explicit debug flag, skip initialization
  if (IS_DEV && !DEBUG && !POSTHOG_KEY) {
    return;
  }

  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    // Capture clicks, inputs, and page views automatically
    autocapture: true,
    // Enable session recording
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '[data-ph-mask]',
    },
    // Respect Do Not Track browser setting
    respect_dnt: true,
    // Capture page views manually via the router hook for SPA accuracy
    capture_pageview: false,
    capture_pageleave: true,
    // Disable in dev unless explicitly enabled
    loaded: (ph) => {
      if (IS_DEV && !DEBUG) {
        ph.opt_out_capturing();
      }
    },
    // Persist across sessions
    persistence: 'localStorage+cookie',
    // Bootstrap with feature flags if needed later
    bootstrap: {},
    // Debug mode for development troubleshooting
    debug: DEBUG,
  });

  initialized = true;
}

/**
 * Identify the current user. Call after login / session restore.
 */
export function identify(
  userId: string,
  traits?: Record<string, string | number | boolean | null>
): void {
  if (!initialized) return;
  posthog.identify(userId, traits);
}

/**
 * Track a named event with optional properties.
 */
export function trackEvent(
  name: string,
  properties?: Record<string, string | number | boolean | null | undefined>
): void {
  if (!initialized) return;
  posthog.capture(name, properties);
}

/**
 * Track a page view. Call on every route change.
 */
export function trackPageView(path?: string): void {
  if (!initialized) return;
  posthog.capture('$pageview', {
    ...(path ? { $current_url: window.location.origin + path } : {}),
  });
}

/**
 * Reset identity — call on logout.
 */
export function reset(): void {
  if (!initialized) return;
  posthog.reset();
}

/**
 * Set group / organization context for tenant-level analytics.
 */
export function setTenant(tenantId: string, traits?: Record<string, string | number | boolean | null>): void {
  if (!initialized) return;
  posthog.group('tenant', tenantId, traits);
}

/**
 * Access the raw PostHog instance (escape hatch for feature flags, etc.).
 */
export function getPostHog(): typeof posthog | null {
  return initialized ? posthog : null;
}
