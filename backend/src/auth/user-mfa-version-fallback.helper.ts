import { PrismaService } from '../prisma/prisma.service';
import { createHash } from 'crypto';

/**
 * INV-CONTRACT-008 — `user_mfa.version` is NOT in the applied schema.
 *
 * `schema.prisma:5803` declares `version Int @default(1)`, but the applied
 * `user_mfa` has no such column: it is added only by the UNAPPLIED
 * `supabase/migrations/20260817016000_version_mfa_factors.sql`. Any select
 * naming it gets 42703 → Prisma P2022. MfaPolicyGuard catches that and fails
 * CLOSED with 503 MFA_POLICY_UNAVAILABLE, so on a tenant with require_mfa every
 * route — and, through the proofMode branch, every MFA settings/enrolment route
 * on every tenant — is answered 503 rather than authorised or denied.
 *
 * The factor generation is therefore read WITHOUT the column when it is
 * absent. Its compatibility generation is derived from applied columns that
 * change on rotation, so the fallback does not leave an old session proof
 * valid after a secret change.
 */
export const MFA_FACTOR_DEFAULT_VERSION = 1;

export interface VerifiedMfaFactor {
  id: string;
  version: number;
  verified_at: Date | null;
}

/**
 * Applied-schema generation surrogate.
 *
 * Before `user_mfa.version` lands, bind a session proof to the encrypted
 * factor material and its last mutation timestamp. A secret rotation therefore
 * invalidates the old proof even though the integer column is unavailable.
 * The first 48 hash bits stay within JavaScript's exact-integer range.
 */
export function deriveAppliedMfaFactorVersion(
  factorId: string,
  secretEncrypted: string | null,
  updatedAt: Date | null,
): number {
  const digest = createHash('sha256')
    .update(factorId)
    .update('\0')
    .update(secretEncrypted ?? '')
    .update('\0')
    .update(updatedAt?.toISOString() ?? '')
    .digest();
  return digest.readUIntBE(0, 6) || MFA_FACTOR_DEFAULT_VERSION;
}

/** The verified, enabled factor derived only from columns in the applied schema. */
export async function loadVerifiedMfaFactor(
  prisma: Pick<PrismaService, 'user_mfa'>,
  userId: string,
): Promise<VerifiedMfaFactor | null> {
  const where = {
    user_id: userId,
    is_enabled: true,
    verified_at: { not: null },
  };
  const factor = await prisma.user_mfa.findFirst({
    where,
    select: {
      id: true,
      verified_at: true,
      secret_encrypted: true,
      updated_at: true,
    },
  });
  return factor
    ? {
        id: factor.id,
        verified_at: factor.verified_at,
        version: deriveAppliedMfaFactorVersion(
          factor.id,
          factor.secret_encrypted,
          factor.updated_at,
        ),
      }
    : null;
}
