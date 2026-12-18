/**
 * FR-004 / FR-011: the portal MFA ceremony's only transport.
 *
 * Mirrors `webSessionMfa` (apps/portal/src/lib/api/auth/web-session.ts)
 * request-for-request: enrollment uses `/api/v1/auth/web-session/mfa/enroll` through the BFF
 * cookie session, the session-bound CSRF header, `X-Idempotency-Key` equal to
 * the body `intent_id`, and never an Authorization header. It exists only
 * because `WebSessionError` carries the failure class and status but not the
 * server `code`, and the ceremony must discriminate by code. The fetch
 * wrapper below reads the error body's `code` and nothing else; a success
 * body (which may hold the one-time otpauth URI) is never inspected here.
 */
import { currentCsrfToken, webSessionMfa, type MfaEnrolment } from '@/lib/api/auth/web-session';
import { webSessionRequest, WebSessionError } from '@/lib/api/auth/web-session-helpers';
import { readErrorCode, type MfaAction } from './mfa-error-map';

export type { MfaEnrolment };

export interface MfaResult {
  status: 'verified' | 'removed' | 'replaced' | string;
  reauthentication_required?: boolean;
}

/** A failure with the server code (null when no response or no code arrived). */
export class MfaTransportError extends Error {
  constructor(
    readonly code: string | null,
    readonly responded: boolean,
  ) {
    super('mfa ceremony request failed');
    this.name = 'MfaTransportError';
  }
}

export interface MfaTransport {
  enroll(friendlyName: string, intentId: string): Promise<MfaEnrolment>;
  verify(factorId: string, code: string, intentId: string): Promise<MfaResult>;
  challenge(factorId: string, code: string, intentId: string): Promise<MfaResult>;
  replace(factorId: string, replacementFactorId: string, intentId: string): Promise<MfaResult>;
  remove(factorId: string, intentId: string): Promise<MfaResult>;
}

function capturingFetch(sink: { code: string | null; responded: boolean }): typeof fetch {
  return async (input, init) => {
    const response = await globalThis.fetch(input, init);
    sink.responded = true;
    if (!response.ok) {
      try {
        sink.code = readErrorCode(await response.clone().json());
      } catch {
        sink.code = null;
      }
    }
    return response;
  };
}

async function call<T>(action: MfaAction, body: Record<string, unknown>, intentId: string): Promise<T> {
  return send<T>(`/auth/mfa/${action}`, { ...body, intent_id: intentId }, intentId);
}

async function send<T>(path: string, body: Record<string, unknown>, idempotencyKey?: string): Promise<T> {
  const sink = { code: null as string | null, responded: false };
  try {
    return await webSessionRequest<T>({
      method: 'POST',
      path,
      body,
      csrf: currentCsrfToken(),
      idempotencyKey,
      fetchImpl: capturingFetch(sink),
    });
  } catch (error) {
    // A forward-compatible `code` on WebSessionError wins over the captured one.
    const carried = (error as { code?: unknown } | null)?.code;
    const code = typeof carried === 'string' ? carried : sink.code;
    const responded = sink.responded || (error instanceof WebSessionError && error.status > 0);
    throw new MfaTransportError(code, responded);
  }
}

/** Production transport: request shapes are exactly those of `webSessionMfa`. */
export const bffMfaTransport: MfaTransport = {
  verify: (factorId, code) => verifyPending(factorId, code),
  enroll: (_friendlyName, intentId) =>
    send<{ factor_ref: string; otpauth_uri: string }>(
      '/auth/web-session/mfa/enroll', { intent_id: intentId }, intentId,
    ).then(({ factor_ref, otpauth_uri }): MfaEnrolment => ({ factor_id: factor_ref, otpauth_uri })),
  // INV-SEC-075: the sign-in challenge uses the cookie-session route, admitted
  // before the second factor; the native /auth/mfa/challenge is not.
  challenge: (factorId, code) =>
    send<MfaResult>('/auth/web-session/mfa/challenge', { factor_ref: factorId, code }),
  replace: (factorId, replacementFactorId, intentId) =>
    call<MfaResult>('replace', { factor_id: factorId, replacement_factor_id: replacementFactorId }, intentId),
  remove: (factorId, intentId) => call<MfaResult>('remove', { factor_id: factorId }, intentId),
};

/**
 * Adapter over the shared `webSessionMfa` client, for callers that do not
 * need code discrimination (failures surface with a null code).
 */
export const sharedWebSessionMfaTransport: MfaTransport = {
  verify: (f, c) => wrap(webSessionMfa.verify(f, c)),
  enroll: (n, i) => wrap(webSessionMfa.enroll(n, i)),
  challenge: (f, c) => wrap(webSessionMfa.challenge(f, c)),
  replace: (f, r, i) => wrap(webSessionMfa.replace(f, r, i)),
  remove: (f, i) => wrap(webSessionMfa.remove(f, i)),
};

async function verifyPending(factorId: string, code: string): Promise<MfaResult> {
  const sink = { code: null as string | null, responded: false };
  try {
    return await webSessionMfa.verify(factorId, code, capturingFetch(sink));
  } catch {
    throw new MfaTransportError(sink.code, sink.responded);
  }
}

async function wrap<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (error) {
    const carried = (error as { code?: unknown } | null)?.code;
    const responded = error instanceof WebSessionError && error.status > 0;
    throw new MfaTransportError(typeof carried === 'string' ? carried : null, responded);
  }
}
