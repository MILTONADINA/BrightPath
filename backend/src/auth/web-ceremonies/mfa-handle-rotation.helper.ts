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

export function writeMfaHandleCookie(
  ctx: CeremonyContext,
  policy: Pick<BffHttpPolicy, 'sessionCookie'>,
  response: Pick<Response, 'setHeader'>,
): void {
  const rotation = committed.get(ctx);
  if (!rotation) return;
  committed.delete(ctx);
  response.setHeader(
    'Set-Cookie',
    policy.sessionCookie(rotation.handle, rotation.expiresAt, new Date()),
  );
}
