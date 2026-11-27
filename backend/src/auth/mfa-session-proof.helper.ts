import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { MfaFactorProof } from '../security/security-mfa-factor-version.helper';
import { isMissingSchemaError } from '../common/pending-schema.helper';

/**
 * Two kinds of record live here; only the FIRST is assurance.
 *
 * 1. Provider-owned elevation (FR-004 / FR-014, SECURITY_SPEC 1.6,
 *    BP-BLUEPRINT-0148): `loadSessionElevation` reads the row written by
 *    `auth-ceremonies/mfa-elevation.helper.ts` or the BFF custody transaction after the identity provider
 *    verified a TOTP code. This is the ONLY input the request snapshot uses
 *    to derive aal2.
 * 2. LEGACY `user_sessions.device_info` proof (`recordMfaSessionProof`,
 *    `mfaSessionProof`): written only by the quarantined BrightPath verifier,
 *    which LegacyCredentialWriteGuard now denies. It is kept for that legacy
 *    module's compile surface and is NEVER read for assurance.
 */

export const MFA_SESSION_VERIFIED_AT = 'mfa_verified_at';
export const MFA_SESSION_FACTOR_ID = 'mfa_factor_id';
export const MFA_SESSION_FACTOR_VERSION = 'mfa_factor_version';

interface MfaSessionIdentity {
  sub?: string;
  tenant_id?: string | null;
  sessionId?: string | null;
  exp?: number;
}

function identityFrom(value: unknown): MfaSessionIdentity {
  return value && typeof value === 'object' ? value : {};
}

function expiryFrom(identity: MfaSessionIdentity): Date {
  return typeof identity.exp === 'number' && Number.isFinite(identity.exp)
    ? new Date(identity.exp * 1000)
    : new Date(Date.now() + 60 * 60 * 1000);
}

function jsonObject(value: unknown): Record<string, Prisma.JsonValue> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, Prisma.JsonValue>)
    : {};
}

export interface MfaSessionProof {
  at: Date;
  factorId: string;
  factorVersion: number;
}

/** Read a complete server-recorded proof bound to one factor version. */
export function mfaSessionProof(deviceInfo: unknown): MfaSessionProof | null {
  const metadata = jsonObject(deviceInfo);
  const raw = metadata[MFA_SESSION_VERIFIED_AT];
  const factorId = metadata[MFA_SESSION_FACTOR_ID];
  const factorVersion = metadata[MFA_SESSION_FACTOR_VERSION];
  if (typeof raw !== 'string') return null;
  const time = Date.parse(raw);
  return Number.isFinite(time) &&
    typeof factorId === 'string' &&
    typeof factorVersion === 'number' &&
    Number.isInteger(factorVersion)
    ? { at: new Date(time), factorId, factorVersion }
    : null;
}

export function mfaSessionProofAt(deviceInfo: unknown): Date | null {
  return mfaSessionProof(deviceInfo)?.at ?? null;
}

/** Bind one successful MFA challenge to the exact Supabase session_id. */
export async function recordMfaSessionProof(
  prisma: PrismaService,
  userId: string,
  rawIdentity: unknown,
  factor: MfaFactorProof,
): Promise<void> {
  const identity = identityFrom(rawIdentity);
  if (identity.sub !== userId) {
    throw new ForbiddenException({
      code: 'MFA_SESSION_MISMATCH',
      message: 'MFA verification must be completed by the signed-in user.',
    });
  }
  if (!identity.sessionId) {
    throw new ForbiddenException({
      code: 'MFA_SESSION_REQUIRED',
      message: 'Sign in again before completing MFA verification.',
    });
  }

  const tenantId = identity.tenant_id ?? null;
  const existing = await prisma.user_sessions.findFirst({
    where: {
      user_id: userId,
      tenant_id: tenantId,
      session_token: identity.sessionId,
    },
    select: {
      id: true,
      device_info: true,
      is_active: true,
      ended_at: true,
    },
  });
  if (existing && (existing.is_active === false || existing.ended_at)) {
    throw new ForbiddenException({
      code: 'MFA_SESSION_REVOKED',
      message: 'This session has been revoked. Sign in again.',
    });
  }
  const now = new Date();
  const deviceInfo = {
    ...jsonObject(existing?.device_info),
    [MFA_SESSION_VERIFIED_AT]: now.toISOString(),
    [MFA_SESSION_FACTOR_ID]: factor.factorId,
    [MFA_SESSION_FACTOR_VERSION]: factor.factorVersion,
  } as Prisma.InputJsonObject;

  if (existing) {
    await prisma.user_sessions.update({
      where: { id: existing.id },
      data: {
        device_info: deviceInfo,
        expires_at: expiryFrom(identity),
        last_active_at: now,
        updated_at: now,
      },
    });
    return;
  }

  await prisma.user_sessions.create({
    data: {
      user_id: userId,
      tenant_id: tenantId,
      session_token: identity.sessionId,
      device_info: deviceInfo,
      expires_at: expiryFrom(identity),
      is_active: true,
    },
  });
}

/** A provider-owned elevation of one provider session (assurance aal2). */
export interface SessionElevation {
  factorId: string;
  /** Epoch ms of the provider-verified challenge. */
  elevatedAtMs: number;
  /** BFF principal epoch the elevation is bound to (bff_revoke_all drops it). */
  principalEpoch: number;
}

type ElevationDb = Pick<PrismaService, '$queryRaw'>;

/**
 * Reads the live elevation of exactly (subject, provider session). Never reads
 * `user_mfa`, a factor secret or the legacy device_info proof. A row from an
 * older principal epoch (any bff_revoke_all since) or a revoked row is not
 * assurance. Proof also expires after 15 minutes; BFF proof additionally needs
 * its original live custody generation. No session id means no elevation and no query.
 *
 * Fail direction: a not-yet-applied migration answers "no elevation" (aal1,
 * the lower assurance); any other read failure throws so the snapshot fails
 * closed.
 */
export async function loadSessionElevation(
  db: ElevationDb,
  subjectId: string,
  sessionId: string | null,
): Promise<SessionElevation | null> {
  if (!sessionId) return null;
  type Row = { factor_id: string; elevated_at: Date; principal_epoch: number };
  let rows: Row[];
  try {
    rows = await db.$queryRaw<Row[]>(Prisma.sql`
      SELECT e.factor_id, e.elevated_at, e.principal_epoch
        FROM public.auth_mfa_elevations e
        JOIN public.bff_session_principals p
          ON p.user_id = e.subject_user_id AND p.epoch = e.principal_epoch
       WHERE e.subject_user_id = ${subjectId}::uuid
         AND e.provider_session_id = ${sessionId}::text
         AND e.revoked_at IS NULL
         AND e.elevated_at > clock_timestamp() - interval '15 minutes'
         AND e.elevated_at <= clock_timestamp()
         AND (e.bff_session_id IS NULL OR EXISTS (
           SELECT 1 FROM public.bff_sessions s
            WHERE s.id = e.bff_session_id AND s.user_id = e.subject_user_id
              AND s.generation = e.bff_generation AND s.principal_epoch = e.principal_epoch
              AND s.state = 'ACTIVE' AND s.terminal_at IS NULL
              AND s.idle_expires_at > clock_timestamp()
              AND s.absolute_expires_at > clock_timestamp()))
       ORDER BY e.elevated_at DESC
       LIMIT 1`);
  } catch (error) {
    if (isMissingSchemaError(error)) return null;
    throw error;
  }
  const row = Array.isArray(rows) ? rows[0] : undefined;
  if (!row || typeof row.factor_id !== 'string' || !row.factor_id) return null;
  const at =
    row.elevated_at instanceof Date
      ? row.elevated_at.getTime()
      : Date.parse(String(row.elevated_at));
  if (!Number.isFinite(at) || !Number.isSafeInteger(row.principal_epoch))
    return null;
  return {
    factorId: row.factor_id,
    elevatedAtMs: at,
    principalEpoch: row.principal_epoch,
  };
}
