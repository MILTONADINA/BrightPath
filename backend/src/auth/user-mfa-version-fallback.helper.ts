import { PrismaService } from '../prisma/prisma.service';
import { isMissingColumnError } from './applied-schema-fallback.helper';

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
 * The factor generation is therefore read WITHOUT the column when the column is
 * absent, and the version falls back to the schema's own default (1) so the
 * value matches what the post-migration database would hold for a factor that
 * was never rotated. The proof stays bound to `factorId` + `verified_at`, which
 * are applied columns and are already compared: re-enrolment changes the id and
 * re-verification moves `verified_at`, so both still invalidate a stale session
 * proof. What is lost until the migration lands is invalidation of a rotation
 * that changes NEITHER — the honest cost of the column not existing, and
 * strictly better than answering 503 to everyone.
 */
export const MFA_FACTOR_DEFAULT_VERSION = 1;

export interface VerifiedMfaFactor {
  id: string;
  version: number;
  verified_at: Date | null;
}

/** The verified, enabled factor for this user, tolerant of the pending column. */
export async function loadVerifiedMfaFactor(
  prisma: Pick<PrismaService, 'user_mfa'>,
  userId: string,
): Promise<VerifiedMfaFactor | null> {
  const where = {
    user_id: userId,
    is_enabled: true,
    verified_at: { not: null },
  };
  try {
    return await prisma.user_mfa.findFirst({
      where,
      select: { id: true, version: true, verified_at: true },
    });
  } catch (error) {
    if (!isMissingColumnError(error)) throw error;
    const factor = await prisma.user_mfa.findFirst({
      where,
      select: { id: true, verified_at: true },
    });
    return factor ? { ...factor, version: MFA_FACTOR_DEFAULT_VERSION } : null;
  }
}
