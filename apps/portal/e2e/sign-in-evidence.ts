import { createReadEvidence, SIGN_IN_LANDING_PATHS, type ReadAnswer } from './shell-read-evidence';
import type { ObservedReadFailure } from './throttle-pacing';

/** The password sign-in the portal form sends (packages/shared operations: BffWebSessionController_login). */
export const LOGIN_METHOD = 'POST';
export const LOGIN_PATH = '/api/v1/auth/web-session/login';

/**
 * INV-SEC-197: evidence for the landing recovery of ONE password sign-in. It is inert until `begin()` (called
 * immediately before the submission), counts only answers to requests issued after that point, and offers a failing
 * landing read only once the login POST itself answered 2xx. A failed or unobserved login POST leaves no recovery.
 * `request` is any stable identity of the issuing request (the Playwright Request object).
 */
export interface SignInEvidence {
  begin: () => void;
  issued: (request: object) => void;
  record: (request: object, answer: ReadAnswer) => void;
  /** Forget the landing reads (and in-flight older requests) before each recovery navigation; the login verdict stays. */
  beginAttempt: () => void;
  blocking: () => ObservedReadFailure | null;
}

export function createSignInEvidence(): SignInEvidence {
  const reads = createReadEvidence(SIGN_IN_LANDING_PATHS);
  let issued = new WeakSet<object>();
  let armed = false;
  let loginAccepted = false;
  return {
    begin: () => {
      armed = true;
      loginAccepted = false;
      issued = new WeakSet<object>();
      reads.reset();
    },
    issued: (request) => {
      if (armed) issued.add(request);
    },
    record: (request, answer) => {
      if (!armed || !issued.has(request)) return;
      if (answer.method === LOGIN_METHOD && answer.path === LOGIN_PATH) {
        loginAccepted = answer.status >= 200 && answer.status < 300;
        return;
      }
      reads.record(answer);
    },
    beginAttempt: () => {
      issued = new WeakSet<object>();
      reads.reset();
    },
    blocking: () => (loginAccepted ? reads.blocking() : null),
  };
}
