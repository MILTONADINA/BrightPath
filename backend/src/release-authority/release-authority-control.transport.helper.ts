import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { bffSessionIdOf } from '../auth/bff-session-authenticator';
import { requestGrantPrincipalId } from '../common/request-identity';
import type { ReleaseActivationState } from '../release-activation/release-activation-states';
import { isPlainObject } from './release-authority-canonical.helper';
import type { ControlOwnerAct } from './release-authority-control.dto';

/**
 * ADR-007 transport policy for the control plane. Everything here can only
 * subtract from the request: the operator session, the root-signed WIDEN
 * receipt and the durable compare-and-set in the store remain the authority.
 */

export const CONTROL_SESSION_REQUIRED =
  'RELEASE_AUTHORITY_OPERATOR_SESSION_REQUIRED';
export const CONTROL_ACTOR_MISMATCH = 'RELEASE_AUTHORITY_ACTOR_MISMATCH';
export const CONTROL_OWNER_ACT_REFUSED =
  'RELEASE_AUTHORITY_OWNER_ACT_NOT_PERMITTED_FOR_EDGE';

const NOT_FOUND_REFUSALS = new Set(['INTENT_NOT_ACCESSIBLE', 'NOT_ADMITTED']);
const CONFLICT_REFUSALS = new Set([
  'CAS_CONFLICT',
  'INTENT_CONFLICT',
  'FENCE_MISSING',
  'CLOCK_ROLLBACK',
]);
const INVALID_REFUSALS = new Set([
  'FORBIDDEN_EDGE',
  'TERMINAL_STATE',
  'COHORT_CANNOT_BE_BASELINE',
  'SEQUENCE_ROLLBACK',
  'OWNER_RECEIPT_REQUIRED',
]);

/**
 * The server-owned session reference: the id of the server-side web (BFF)
 * session the BFF intake authenticated THIS request's principal from
 * (`bffSessionIdOf`, never a request field, header or claim). A bearer or
 * anonymous principal has none: release control is a web-session act
 * (ADR-007 Amendment 4, ruling R1). The installed ControlAuthority resolves
 * the reference again server-side. No reference, no request.
 */
export function operatorSession(req: AuthenticatedRequest): string {
  const reference = bffSessionIdOf(req.user);
  if (typeof reference !== 'string' || reference.length === 0) {
    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: CONTROL_SESSION_REQUIRED,
      message: 'An authenticated operator session is required.',
    });
  }
  return reference;
}

/** `actor_ref` is audit attribution; it must name the authenticated principal. */
export function assertControlActor(
  req: AuthenticatedRequest,
  actorRef: string,
): void {
  if (requestGrantPrincipalId(req) !== actorRef) {
    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: CONTROL_ACTOR_MISMATCH,
      message:
        'The request is not attributable to the authenticated principal.',
    });
  }
}

/**
 * D10-6 edge/act ceiling. Returns a refusal code when this act may never be
 * used for this edge, without deciding whether the edge itself is allowed —
 * the store's transaction does that from durable state.
 */
export function ownerActRefusal(
  from: ReleaseActivationState,
  to: ReleaseActivationState,
  act: ControlOwnerAct,
): string | null {
  // Terminal REVOKE: only the owner's T4 emergency-disable act (D10-6).
  if (to === 'REVOKED')
    return act === 'EMERGENCY_DISABLE' ? null : CONTROL_OWNER_ACT_REFUSED;
  // The two stop edges: owner session or either emergency signature.
  const stopEdge =
    (from === 'STAGED' && to === 'DISABLED') ||
    (from === 'ENABLED' && to === 'SUSPENDED');
  if (stopEdge) return null;
  // Widening, expiry and supersession are the owner's session act only; an
  // emergency key never promotes, widens or advances a manifest.
  return act === 'OWNER_SESSION' ? null : CONTROL_OWNER_ACT_REFUSED;
}

export function assertOwnerAct(
  from: ReleaseActivationState,
  to: ReleaseActivationState,
  act: ControlOwnerAct,
): void {
  const refusal = ownerActRefusal(from, to, act);
  if (refusal) {
    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: refusal,
      message: 'This owner act is not permitted for the requested edge.',
    });
  }
}

function refusalPayload(code: string) {
  return {
    error: 'Refused',
    code: `RELEASE_AUTHORITY_${code}`,
    message: 'The release-authority operation is refused.',
  };
}

/**
 * Maps a typed control outcome to the one registered refusal response. An
 * unrecognised or malformed outcome is never a success: it refuses.
 */
export function controlEffect<T>(outcome: T): T {
  if (!isPlainObject(outcome)) throw unavailable();
  const name = outcome.outcome;
  if (name === 'REFUSED') {
    const code = outcome.code;
    if (typeof code !== 'string' || code.length === 0) throw unavailable();
    throw refusal(code);
  }
  if (name === 'UNAVAILABLE') throw unavailable();
  return wireSafe(outcome);
}

/**
 * Prisma returns Postgres bigint counters (fence generation) as JS bigint, which
 * JSON.stringify cannot serialise: a committed effect would surface as a 500.
 * Counters are small, so a safe integer becomes a number; anything else is
 * refused as unavailable rather than silently truncated.
 */
function wireSafe<T>(value: T): T {
  if (typeof value === 'bigint') {
    const asNumber = Number(value);
    if (!Number.isSafeInteger(asNumber)) throw unavailable();
    return asNumber as T;
  }
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    return items.map((item) => wireSafe(item)) as T;
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) out[key] = wireSafe(item);
    return out as T;
  }
  return value;
}

function refusal(code: string): Error {
  const payload = refusalPayload(code);
  if (NOT_FOUND_REFUSALS.has(code))
    return new NotFoundException({ ...payload, statusCode: 404 });
  if (CONFLICT_REFUSALS.has(code))
    return new ConflictException({ ...payload, statusCode: 409 });
  if (INVALID_REFUSALS.has(code))
    return new UnprocessableEntityException({ ...payload, statusCode: 422 });
  // Unknown refusal: still a refusal, never a success path.
  return new ForbiddenException({ ...payload, statusCode: 403 });
}

function unavailable(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    statusCode: 503,
    error: 'Service Unavailable',
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    message: 'The release-authority control plane is unavailable.',
  });
}
