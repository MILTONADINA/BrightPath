import { UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { BFF_PRIVATE_HEADERS } from './bff-http-policy.helper';
import { hasValidatedBffPrincipal } from './bff-request-intake.guard';
import { sessionHandleOf } from './bff-session-handle.helper';
import type { BffWebSessionRuntime } from './bff-web-session.runtime';
import type { BffSessionAuthenticator } from './bff-session-authenticator';
import type { BffSubjectReference } from './bff-subject-reference.helper';
import { carriedSnapshotOf } from './request-authorization-snapshot.helper';
import { mfaStillRequired } from './mfa-policy.guard';
import type {
  BffPreprincipalAnswerDto,
  BffPrincipalDto,
  BffSessionStatusDto,
} from './dto/bff-web-session.dto';

export type BffPrincipal = Awaited<
  ReturnType<BffSessionAuthenticator['authenticate']>
>;

/**
 * Principal summary of the stage-two status read only. No provider token,
 * handle, binding or session id.
 *
 * `assurance` and `mfaRequired` come from the immutable authorization snapshot
 * the strategy carried on this principal when it validated the provider token
 * (FR-014), so status re-derives them on every call from the provider-owned
 * elevation of the current provider session. Without a carried snapshot the
 * projection claims nothing: aal1 and no client-side MFA prompt
 * (MfaPolicyGuard still enforces server-side).
 */
export function principalSummary(
  principal: BffPrincipal,
  subjects: Pick<BffSubjectReference, 'of'>,
): BffPrincipalDto {
  const snapshot = carriedSnapshotOf(principal);
  const assurance = snapshot?.assurance === 'aal2' ? 'aal2' : 'aal1';
  return {
    userId: principal.userId,
    tenantId: principal.tenant_id ?? null,
    role: principal.role,
    mustChangePassword: principal.mustChangePassword === true,
    assurance,
    mfaRequired: snapshot ? mfaStillRequired(snapshot) : false,
    subjectReference: subjects.of(principal.userId),
  };
}

/**
 * Writes the opaque handle cookie (Decision 2) and returns the pre-principal
 * answer (ADR-007 §7): the subject reference and the CSRF token, nothing else.
 * The reference is derived before the cookie is written, so a missing key
 * never leaves a cookie behind. Cookie expiry is the idle deadline, bounded by
 * the absolute one.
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
): BffPreprincipalAnswerDto {
  const subjectReference = runtime.subjectReference.of(
    session.principal.userId,
  );
  const expiresAt = new Date(
    Math.min(now + runtime.idleMs, session.absoluteExpiresAt.getTime()),
  );
  res.set(BFF_PRIVATE_HEADERS);
  res.setHeader(
    'Set-Cookie',
    runtime.policy.sessionCookie(session.handle, expiresAt, new Date(now)),
  );
  return {
    subjectReference,
    csrfToken: runtime.policy.csrfToken(session.handle),
  };
}

/**
 * Sign-in (`auth.bff.web_session_login`). ADR-007 §7: "If the key is absent,
 * sign-in and refresh are refused": checked before any provider call or
 * session write.
 */
export async function signIn(
  runtime: BffWebSessionRuntime,
  credentials: { email: string; password: string },
  res: Response,
): Promise<BffPreprincipalAnswerDto> {
  runtime.subjectReference.assertConfigured();
  const session = await runtime.lifecycle.passwordLogin(
    credentials.email,
    credentials.password,
  );
  return issueSession(runtime, session, res);
}

/**
 * Refresh (`auth.bff.web_session_refresh`). Refused before the handle is
 * claimed when the key is absent. A refusal after the claim (the tenant link
 * gone, ADR-007 §7: "the refresh is refused and the session is ended", or any
 * other failed rotation) has already revoked the server session, so the
 * cookie is cleared with it.
 */
export async function rotateSession(
  runtime: BffWebSessionRuntime,
  handle: string,
  res: Response,
): Promise<BffPreprincipalAnswerDto> {
  runtime.subjectReference.assertConfigured();
  const session = await runtime.lifecycle.refresh(handle, () => {
    res.setHeader('Set-Cookie', runtime.policy.clearCookie());
  });
  return issueSession(runtime, session, res);
}

/** Stage-two status read: the principal summary and the session CSRF value. */
export function sessionStatus(
  runtime: BffWebSessionRuntime,
  req: Request,
): BffSessionStatusDto {
  const handle = sessionHandleOf(runtime, req);
  if (!hasValidatedBffPrincipal(req)) throw new UnauthorizedException();
  return {
    principal: principalSummary(
      req.user as BffPrincipal,
      runtime.subjectReference,
    ),
    csrfToken: runtime.policy.csrfToken(handle),
  };
}
