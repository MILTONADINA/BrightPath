/**
 * PostHog Analytics Integration
 *
 * Provides product analytics via PostHog. Initializes lazily and
 * gracefully no-ops when the API key is absent (e.g. local dev).
 *
 * INV-SEC-032: nothing starts unless the recorded owner decision permits
 * PostHog AND the build explicitly enables it. A key alone starts nothing.
 *
 * Environment variables:
 *   VITE_TELEMETRY_POSTHOG_ENABLED — must be exactly "true" (with the decision)
 *   VITE_POSTHOG_KEY  — PostHog project API key (required for tracking)
 *   VITE_POSTHOG_HOST — PostHog ingest host (default: https://us.i.posthog.com)
 *   VITE_POSTHOG_DEBUG — Set to "true" to enable PostHog debug mode
 */

import posthog, { type CaptureResult } from 'posthog-js';
import { isTelemetryPermitted } from '@/lib/telemetry/telemetry-gate';

const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const POSTHOG_HOST = (import.meta.env.VITE_POSTHOG_HOST as string) || 'https://us.i.posthog.com';
const IS_DEV = import.meta.env.DEV;
const DEBUG = import.meta.env.VITE_POSTHOG_DEBUG === 'true';

let initialized = false;

const SENSITIVE_ROUTE = /^\/(accept-invitation|reset-password|set-password|auth\/callback)(?:\/|$)/;
const SECRET_VALUE = /([?&#]|\b)(token|code|access_token|refresh_token|code_verifier)=([^&#\s]+)/gi;

export function redactAnalyticsUrl(value: string): string {
  try {
    const url = new URL(value, window.location.origin);
    return `${url.origin}${url.pathname}`;
  } catch {
    return value.split(/[?#]/, 1)[0];
  }
}

function sensitivePath(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    return SENSITIVE_ROUTE.test(new URL(value, window.location.origin).pathname);
  } catch {
    return SENSITIVE_ROUTE.test(value.split(/[?#]/, 1)[0]);
  }
}

function redactSecrets(value: unknown, key = ''): unknown {
  if (typeof value === 'string') {
    if (/url|href|referrer/i.test(key) || /^[a-z]+:\/\//i.test(value)) {
      return redactAnalyticsUrl(value);
    }
    return value.replace(SECRET_VALUE, '$1$2=[redacted]');
  }
  if (Array.isArray(value)) return value.map((item) => redactSecrets(item, key));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([childKey, child]) => [
        childKey,
        redactSecrets(child, childKey),
      ]),
    );
  }
  return value;
}

export function sanitizePostHogEvent(event: CaptureResult | null): CaptureResult | null {
  if (!event) return null;
  const eventUrl = event.properties?.$current_url;
  if (sensitivePath(eventUrl) || sensitivePath(window.location.href)) return null;
  return redactSecrets(event) as CaptureResult;
}

export const maskReplayText = (): string => '[masked]';

export const POSTHOG_PRIVACY_CONFIG = {
  mask_all_text: true,
  mask_all_element_attributes: true,
  autocapture: { url_ignorelist: [SENSITIVE_ROUTE] },
  session_recording: {
    maskAllInputs: true,
    maskTextFn: maskReplayText,
  },
  get_current_url: redactAnalyticsUrl,
  before_send: sanitizePostHogEvent,
} as const;

/**
 * Initialize PostHog. Safe to call multiple times — subsequent calls are no-ops.
 * In development, PostHog is disabled unless VITE_POSTHOG_KEY is explicitly set.
 */
export function initPostHog(): void {
  if (initialized) return;

  // INV-SEC-032: every caller passes through this single gate.
  if (!isTelemetryPermitted('posthog')) return;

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
    ...POSTHOG_PRIVACY_CONFIG,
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
    ...(path ? { $current_url: redactAnalyticsUrl(window.location.origin + path) } : {}),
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
