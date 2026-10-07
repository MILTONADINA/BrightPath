/**
 * INV-SEC-028 portal transport selector (ADR-005).
 *
 * Build-time and disabled by default: only the exact value `true` of
 * VITE_ENABLE_BFF_WEB_SESSION selects the same-origin cookie transport. The
 * backend's BFF_WEB_SESSION_ENABLED stays the runtime authority: while it is
 * disabled the web-session endpoints answer 503 and this mode reports sign-in
 * as unavailable. It never falls back to a browser-persisted provider session.
 */
export function isBffWebSessionMode(): boolean {
  return import.meta.env.VITE_ENABLE_BFF_WEB_SESSION === 'true';
}

/** Same-origin API path; Vercel rewrites it to the backend before the SPA fallback. */
export const WEB_SESSION_API_BASE = '/api/v1';
