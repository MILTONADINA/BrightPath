import type { Response } from 'express';
import type { BffHttpPolicy } from '../bff-http-policy.helper';
import type { CeremonyContext } from './ceremony-context.helper';

interface Rotation {
  readonly handle: string;
  readonly expiresAt: Date;
  readonly generation: number;
}

// Request-local, backend-only custody: never add a handle to a DTO or context
// that could be serialized. Publish only AFTER the assurance transaction commits.
const committed = new WeakMap<CeremonyContext, Rotation>();

export function recordMfaHandleRotation(
  ctx: CeremonyContext,
  rotation: Rotation,
): void {
  committed.set(ctx, rotation);
}

/** A purpose proof following TOTP belongs to the newly rotated generation. */
export function mfaSessionGeneration(ctx: CeremonyContext): number {
  return committed.get(ctx)?.generation ?? ctx.generation;
}

/**
 * Publishes a committed rotation as the session cookie and returns the CSRF
 * value bound to the rotated handle; null when this request rotated nothing.
 * INV-SEC-262: the rotating route answers that value in its own body. The value
 * the client held is bound to the old handle and is refused from now on, and a
 * release-restricted runtime refuses GET /auth/web-session/status until a
 * manifest is admitted, so this response is the only admitted carrier of the
 * value the next unsafe request must present. Derivation and enforcement are
 * unchanged (ADR-007 Amendment 4: the normal session and CSRF contract).
 */
export function writeMfaHandleCookie(
  ctx: CeremonyContext,
  policy: Pick<BffHttpPolicy, 'sessionCookie' | 'csrfToken'>,
  response: Pick<Response, 'setHeader'>,
): string | null {
  const rotation = committed.get(ctx);
  if (!rotation) return null;
  committed.delete(ctx);
  // Both values first: a failure never publishes a cookie without its CSRF value.
  const csrfToken = policy.csrfToken(rotation.handle);
  const cookie = policy.sessionCookie(
    rotation.handle,
    rotation.expiresAt,
    new Date(),
  );
  response.setHeader('Set-Cookie', cookie);
  return csrfToken;
}
