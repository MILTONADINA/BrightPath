import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  principalLivenessFailure,
  requireRequestSnapshot,
} from '../auth/request-authorization-snapshot.helper';
import { ceremonyUnavailable } from './auth-abuse-budget.service';

/**
 * FR-004 / FR-014 / SECURITY_SPEC 1.6 (BP-BLUEPRINT-0148, -0150): the ONLY
 * writer of MFA assurance. A provider-verified TOTP challenge elevates exactly
 * one provider session of exactly one subject, recorded in
 * `auth_mfa_elevations` (closed control-plane class; no client grant). The row
 * carries no factor secret and no code: only subject, provider session id,
 * provider factor id, time and the subject's BFF principal epoch.
 *
 * Assurance is aal2 only while (a) the row is unrevoked and (b) its epoch
 * equals the live `bff_session_principals.epoch`, so `bff_revoke_all` (factor
 * removal/replacement, recovery, operator reset) drops every elevation in the
 * same commit without touching this table, and factor removal also revokes
 * the rows explicitly (defence in depth). The reader lives in
 * `auth/mfa-session-proof.helper.ts` so the request snapshot never imports
 * this ceremony module.
 */

type Db = Pick<PrismaService, '$queryRaw'>;

const deny = (code: ErrorCode, message: string) =>
  new DomainException(code, message);

/** Provider session ids are opaque; bound the text so a hostile claim cannot bloat a row. */
const SESSION_ID = /^[A-Za-z0-9._:-]{1,128}$/;

export interface ElevationInput {
  subjectId: string;
  sessionId: string;
  factorId: string;
}

/**
 * Compare-and-swap: inserts the session's one live elevation, or answers false
 * when the session already holds one (a replayed or concurrent challenge).
 * Must run inside the caller's transaction together with the audit event.
 */
export async function recordSessionElevation(
  db: Db,
  input: ElevationInput,
): Promise<boolean> {
  let rows: Array<{ ok: unknown }>;
  try {
    rows = await db.$queryRaw<Array<{ ok: unknown }>>(Prisma.sql`
      SELECT public.auth_mfa_elevate(${input.subjectId}::uuid, ${input.sessionId}::text,
        ${input.factorId}::text) AS ok`);
  } catch {
    throw ceremonyUnavailable();
  }
  if (
    !Array.isArray(rows) ||
    rows.length !== 1 ||
    typeof rows[0]?.ok !== 'boolean'
  ) {
    throw ceremonyUnavailable();
  }
  return rows[0].ok;
}

/** Revokes every live elevation of the subject (factor removal or replacement). */
export async function revokeSubjectElevations(
  db: Db,
  subjectId: string,
): Promise<void> {
  try {
    await db.$queryRaw(Prisma.sql`
      SELECT public.auth_mfa_drop_elevations(${subjectId}::uuid) AS dropped`);
  } catch {
    throw ceremonyUnavailable();
  }
}

type ElevationRequest = { user?: { sub?: unknown; userId?: unknown } };

/**
 * The live provider session a challenge may elevate. Reads only the request's
 * immutable snapshot (attached by SupabaseGuard): a request with no session
 * id, a revoked session, a disabled principal, an inactive tenant or a
 * snapshot for another subject is refused BEFORE the provider is called, so a
 * stale session never consumes a code and never gains assurance.
 */
export function elevationSessionOf(
  request: ElevationRequest,
  subjectId: string,
): string {
  let snapshot;
  try {
    snapshot = requireRequestSnapshot(request);
  } catch {
    throw ceremonyUnavailable();
  }
  const sessionId = snapshot.sessionId;
  if (
    snapshot.subjectId !== subjectId ||
    !sessionId ||
    !SESSION_ID.test(sessionId) ||
    principalLivenessFailure(snapshot) !== null
  ) {
    throw deny(
      ErrorCode.AUTH_SESSION_EXPIRED,
      'Sign in again before completing two-step sign-in.',
    );
  }
  return sessionId;
}
