/**
 * INV-SEC-028 portal transport selector (ADR-005).
 *
 * Production builds (import.meta.env.PROD) ALWAYS select the same-origin
 * cookie transport, whatever VITE_ENABLE_BFF_WEB_SESSION says: a build that
 * forgets the flag must not ship the legacy browser-persisted provider
 * session (the ADR-005 release blocker), so the legacy path is unreachable in
 * a production bundle. Outside production (dev/test, until the legacy path is
 * deleted) only the exact value `true` of the flag selects it. The backend's
 * BFF_WEB_SESSION_ENABLED stays the runtime authority: while it is disabled
 * the web-session endpoints answer 503 and this mode reports sign-in as
 * unavailable. It never falls back to a browser-persisted provider session.
 * Proof: tests/lib/auth/web-session/web-session-production-fail-closed.test.ts
 */
export function isBffWebSessionMode(): boolean {
  return import.meta.env.PROD || import.meta.env.VITE_ENABLE_BFF_WEB_SESSION === 'true';
}

/** Same-origin API path; Vercel rewrites it to the backend before the SPA fallback. */
export const WEB_SESSION_API_BASE = '/api/v1';
