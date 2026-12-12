import type { Page, Response } from '@playwright/test';
import type { ObservedReadFailure } from './throttle-pacing';

/**
 * The reads whose failure makes the shell show "Unable to verify account setup": useOnboardingStatus reads
 * GET /users/me/profile and then GET /auth/roles (src/hooks/useOnboardingStatus.ts); every other read it makes
 * swallows its own failure. INV-SEC-197: a recovery acts only on a failure of one of these reads.
 */
export const SHELL_VERIFICATION_PATHS = ['/api/v1/users/me/profile', '/api/v1/auth/roles'] as const;

/** The reads that decide where a password sign-in lands (never the login or challenge POSTs). */
export const SIGN_IN_LANDING_PATHS = [
  '/api/v1/auth/web-session/status',
  '/api/v1/auth/web-session/mfa/factors',
  '/api/v1/auth/roles',
] as const;

export interface ReadAnswer {
  method: string;
  path: string;
  status: number;
  retryAfter: string | null;
}

export interface ReadEvidence {
  record: (answer: ReadAnswer) => void;
  /** The failure that blocks the current attempt, or null when none of the watched reads is failing. */
  blocking: () => ObservedReadFailure | null;
  /** Forget everything: called at each new document or attempt so older answers never qualify a later one. */
  reset: () => void;
}

function stated(retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) ? seconds : -1;
}

/**
 * Keeps the latest answer of each watched GET read (a success clears that read's failure). Anything else, including
 * every mutation and every unwatched path, is ignored. Any non-429 failure blocks recovery outright; only when every
 * failing watched read is a 429 does the longest stated wait apply.
 */
export function createReadEvidence(paths: readonly string[]): ReadEvidence {
  const latest = new Map<string, ObservedReadFailure>();
  return {
    record: ({ method, path, status, retryAfter }) => {
      if (method !== 'GET' || !paths.includes(path)) return;
      if (status < 400) latest.delete(path);
      else latest.set(path, { status, retryAfter });
    },
    blocking: () => {
      const failures = [...latest.values()];
      const hard = failures.find((failure) => failure.status !== 429);
      if (hard) return hard;
      return failures.reduce<ObservedReadFailure | null>(
        (longest, failure) => (longest === null || stated(failure.retryAfter) > stated(longest.retryAfter) ? failure : longest),
        null,
      );
    },
    reset: () => { latest.clear(); },
  };
}

/** Feeds a page's API answers into `evidence`; returns the detach function. */
export function trackReads(page: Page, evidence: ReadEvidence, resetOnDocument: boolean): () => void {
  const onResponse = (response: Response): void => {
    evidence.record({
      method: response.request().method(),
      path: new URL(response.url()).pathname,
      status: response.status(),
      retryAfter: response.headers()['retry-after'] ?? null,
    });
  };
  const onRequest = (request: ReturnType<Response['request']>): void => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) evidence.reset();
  };
  page.on('response', onResponse);
  if (resetOnDocument) page.on('request', onRequest);
  return () => {
    page.off('response', onResponse);
    if (resetOnDocument) page.off('request', onRequest);
  };
}

const shellEvidence = new WeakMap<Page, ReadEvidence>();

/**
 * The page's shell-verification evidence. The fixture calls it before the first navigation, so the reads of every
 * later document are observed from their first request; the evidence resets at each new document, so it always
 * describes the current load. A page the fixture did not create starts observing at its first call here.
 */
export function shellReadEvidence(page: Page): ReadEvidence {
  const existing = shellEvidence.get(page);
  if (existing) return existing;
  const evidence = createReadEvidence(SHELL_VERIFICATION_PATHS);
  trackReads(page, evidence, true);
  shellEvidence.set(page, evidence);
  return evidence;
}
