import type { Response } from 'express';
import { BFF_PRIVATE_HEADERS } from './bff-http-policy.helper';
import type { BffWebSessionRuntime } from './bff-web-session.runtime';
import type { BffSessionAuthenticator } from './bff-session-authenticator';
import type {
  BffPrincipalDto,
  BffSessionStatusDto,
} from './dto/bff-web-session.dto';

export type BffPrincipal = Awaited<
  ReturnType<BffSessionAuthenticator['authenticate']>
>;

/** Principal summary only. No provider token, handle, binding or session id. */
export function principalSummary(principal: BffPrincipal): BffPrincipalDto {
  return {
    userId: principal.userId,
    tenantId: principal.tenant_id ?? null,
    role: principal.role,
    mustChangePassword: principal.mustChangePassword === true,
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
