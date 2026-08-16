import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from './authenticated-request.interface';
import { recordReauth } from './auth-identity.helpers';

export const REAUTH_PROOF_MAX_AGE_SECONDS = 120;
export const REAUTH_PROOF_CLOCK_SKEW_SECONDS = 30;

type TimestampedAmr = { method: string; timestamp: number };

function isTimestampedPasswordAmr(value: unknown): value is TimestampedAmr {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<TimestampedAmr>;
  return entry.method === 'password' && Number.isSafeInteger(entry.timestamp);
}

/** Resolve a recent password event from the already signature-verified JWT. */
export function freshPasswordAuthenticationAt(
  user: AuthUser,
  nowSeconds = Math.floor(Date.now() / 1000),
): Date {
  const passwordAmr = user.amr?.find(isTimestampedPasswordAmr);
  if (
    !passwordAmr ||
    !Number.isSafeInteger(user.iat) ||
    (user.iat as number) < passwordAmr.timestamp
  ) {
    throw new UnauthorizedException(
      'Fresh password re-authentication proof required',
    );
  }

  const ageSeconds = nowSeconds - passwordAmr.timestamp;
  if (
    ageSeconds > REAUTH_PROOF_MAX_AGE_SECONDS ||
    ageSeconds < -REAUTH_PROOF_CLOCK_SKEW_SECONDS
  ) {
    throw new UnauthorizedException('Re-authentication proof is stale');
  }
  return new Date(passwordAmr.timestamp * 1000);
}

/** Atomically consume a signed proof so the same password event cannot replay. */
export async function consumeFreshReauthProof(
  prisma: PrismaService,
  user: AuthUser,
  tenantId: string,
): Promise<void> {
  const authenticatedAt = freshPasswordAuthenticationAt(user);
  if (!user.sessionId) {
    throw new UnauthorizedException('Session-bound re-authentication required');
  }
  const updated = await recordReauth(
    prisma,
    tenantId,
    user.sub,
    user.sessionId,
    authenticatedAt,
  );
  if (updated !== 1) {
    throw new UnauthorizedException('Re-authentication proof already used');
  }
}
