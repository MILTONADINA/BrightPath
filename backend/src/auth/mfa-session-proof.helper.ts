import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { MfaFactorProof } from '../security/security-mfa-factor-version.helper';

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
