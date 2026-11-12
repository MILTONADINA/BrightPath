import type { Response } from 'express';
import { BFF_PRIVATE_HEADERS } from './bff-http-policy.helper';
import type { BffWebSessionRuntime } from './bff-web-session.runtime';
import type { BffSessionAuthenticator } from './bff-session-authenticator';
import { carriedSnapshotOf } from './request-authorization-snapshot.helper';
import { mfaStillRequired } from './mfa-policy.guard';
import type {
  BffPrincipalDto,
  BffSessionStatusDto,
} from './dto/bff-web-session.dto';

export type BffPrincipal = Awaited<
  ReturnType<BffSessionAuthenticator['authenticate']>
>;

/**
 * Principal summary only. No provider token, handle, binding or session id.
 *
 * `assurance` and `mfaRequired` come from the immutable authorization snapshot
 * the strategy carried on this principal when it validated the provider token
 * (FR-014), so login, refresh and status re-derive them on every call from the
 * provider-owned elevation of the current provider session. Without a carried
 * snapshot the projection claims nothing: aal1 and no client-side MFA prompt
 * (MfaPolicyGuard still enforces server-side).
 */
export function principalSummary(principal: BffPrincipal): BffPrincipalDto {
  const snapshot = carriedSnapshotOf(principal);
  const assurance = snapshot?.assurance === 'aal2' ? 'aal2' : 'aal1';
  return {
    userId: principal.userId,
    tenantId: principal.tenant_id ?? null,
    role: principal.role,
    mustChangePassword: principal.mustChangePassword === true,
    assurance,
    mfaRequired: snapshot ? mfaStillRequired(snapshot) : false,
  };
}

/**
 * Writes the opaque handle cookie (Decision 2) and returns the browser-safe
 * projection. Cookie expiry is the idle deadline, bounded by the absolute one.
 */
export function issueSession(
  runtime: BffWebSessionRuntime,
  session: {
    handle: string;
    principal: BffPrincipal;
    absoluteExpiresAt: Date;
  },
  res: Response,
  now: number = Date.now(),
): BffSessionStatusDto {
  const expiresAt = new Date(
    Math.min(now + runtime.idleMs, session.absoluteExpiresAt.getTime()),
  );
  res.set(BFF_PRIVATE_HEADERS);
  res.setHeader(
    'Set-Cookie',
    runtime.policy.sessionCookie(session.handle, expiresAt, new Date(now)),
  );
  return {
    principal: principalSummary(session.principal),
    csrfToken: runtime.policy.csrfToken(session.handle),
  };
}
