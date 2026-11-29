/**
 * Test-only wire of the ADR-007 §7 (TRUST-R4) session answers.
 *
 * Sign-in and refresh answer `{ subjectReference, csrfToken }` only; the
 * principal, its flags and the subject reference again come from the stage-two
 * status read (`{ principal: { ..., subjectReference }, csrfToken }`). The
 * reference here is a fixed 43-character stand-in per account id, never the
 * server HMAC: the portal treats it as an opaque value it only compares.
 */
export interface WirePrincipal {
  userId: string;
  tenantId: string | null;
  role: string;
  mustChangePassword: boolean;
  assurance?: unknown;
  mfaRequired?: unknown;
  [key: string]: unknown;
}

/** A distinct, valid (43-character base64url) reference per account id. */
export function subjectRefOf(userId: string): string {
  return `R${userId.replace(/[^A-Za-z0-9]/g, '')}`.padEnd(43, 'r').slice(0, 43);
}

/** The status read body for one principal. */
export function statusBodyOf(principal: WirePrincipal, csrfToken: string) {
  return { principal: { ...principal, subjectReference: subjectRefOf(principal.userId) }, csrfToken };
}

/** The sign-in / refresh answer for one principal: nothing else. */
export function answerBodyOf(principal: Pick<WirePrincipal, 'userId'>, csrfToken: string) {
  return { subjectReference: subjectRefOf(principal.userId), csrfToken };
}

/** True for the status read URL. */
export const isStatusUrl = (url: unknown): boolean => String(url).endsWith('/status');

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
const respond = (status: number, body: unknown): Response => ({ status, json: async () => body }) as Response;

/**
 * Answers a sign-in the ADR-007 §7 way (the reference and the CSRF value) and
 * the status read that follows it with the principal; every other request,
 * including later status reads, goes to `rest`.
 */
export function withSignIn(principal: WirePrincipal, csrfToken: string, rest: Fetcher): Fetcher {
  let owed = false;
  return async (url, init) => {
    if (String(url).endsWith('/login')) {
      owed = true;
      return respond(200, answerBodyOf(principal, csrfToken));
    }
    if (owed && isStatusUrl(url)) {
      owed = false;
      return respond(200, statusBodyOf(principal, csrfToken));
    }
    return rest(url, init);
  };
}

/**
 * One body that is both a §7 answer and a status read, for wires that answer
 * every session route alike: the portal reads only the keys of the read it
 * made (the answer parser drops the principal; the backend never sends it).
 */
export function sessionBodyOf(principal: WirePrincipal, csrfToken: string) {
  return { ...statusBodyOf(principal, csrfToken), subjectReference: subjectRefOf(principal.userId) };
}

/**
 * Wraps a test fetch so the status read the portal makes right after a 200
 * sign-in or refresh answer repeats that answer's body, as the server's status
 * read of the same handle would. The inner fetch never sees that read, so its
 * own request counts and queues are unchanged.
 */
export function followUpStatus(inner: Fetcher): Fetcher {
  let owed: Response | null = null;
  return async (url, init) => {
    if (owed && isStatusUrl(url)) {
      const answer = owed;
      owed = null;
      return answer;
    }
    const response = await inner(url, init);
    const path = String(url);
    if ((path.endsWith('/login') || path.endsWith('/refresh')) && response.status === 200) {
      owed = typeof response.clone === 'function' ? response.clone() : response;
    }
    return response;
  };
}
