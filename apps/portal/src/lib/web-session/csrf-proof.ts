/**
 * Feature 42 FR-007: the session-bound CSRF proof lives in module memory only.
 *
 * The backend derives it from the session handle and origin
 * (BffHttpPolicy.csrfToken) and returns it in the login/status/refresh body.
 * It is never written to localStorage, sessionStorage, IndexedDB, a cookie or
 * a log: a page reload re-reads it from `GET /auth/web-session/status`.
 */
export const BFF_CSRF_HEADER = "x-bp-csrf";

/** Same shape the backend accepts (bff-http-policy.helper: 43 base64url chars). */
const CSRF_SHAPE = /^[A-Za-z0-9_-]{43}$/;

let current: string | null = null;

export function isCsrfProofShape(value: unknown): value is string {
  return typeof value === "string" && CSRF_SHAPE.test(value);
}

/** Store a proof received from the BFF. A malformed value clears the proof. */
export function setCsrfProof(value: unknown): void {
  current = isCsrfProofShape(value) ? value : null;
}

export function getCsrfProof(): string | null {
  return current;
}

export function clearCsrfProof(): void {
  current = null;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Header for an unsafe same-origin request; empty for safe methods or no proof. */
export function csrfHeadersFor(method: string | undefined): Record<string, string> {
  const upper = (method ?? "GET").toUpperCase();
  if (SAFE_METHODS.has(upper) || current === null) return {};
  return { [BFF_CSRF_HEADER]: current };
}
