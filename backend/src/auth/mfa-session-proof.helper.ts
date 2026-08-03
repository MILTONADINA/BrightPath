import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export const MFA_SESSION_VERIFIED_AT = 'mfa_verified_at';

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

/** Read a valid server-recorded MFA proof timestamp from session metadata. */
export function mfaSessionProofAt(deviceInfo: unknown): Date | null {
  const raw = jsonObject(deviceInfo)[MFA_SESSION_VERIFIED_AT];
  if (typeof raw !== 'string') return null;
  const time = Date.parse(raw);
  return Number.isFinite(time) ? new Date(time) : null;
}

/** Bind one successful MFA challenge to the exact Supabase session_id. */
export async function recordMfaSessionProof(
  prisma: PrismaService,
  userId: string,
  rawIdentity: unknown,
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
