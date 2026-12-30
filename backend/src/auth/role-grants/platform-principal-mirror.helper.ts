import type { Prisma } from '@prisma/client';

/**
 * INV-AUTHZ-172: a tenant-less principal that receives a PLATFORM grant holds a
 * tenant-less, live public.users mirror, written in the grant's transaction.
 *
 * Every request snapshot reads user liveness and revocation from that mirror
 * (snapshotUserFromRow / snapshotRevokedFromRow): a principal without one reads
 * as inactive AND revoked, so the control-plane prerequisite admission refuses
 * it (ADR-007 Amendment 4 section 6) and no release-control step-up can ever be
 * obtained. Neither operator bootstrap wrote it; found by the uncounted
 * hosted-runbook trial on b484ebfad9 (section 11 elevate PREREQUISITE_REFUSED).
 *
 * Nothing is fabricated, merged or rehomed: the e-mail is the principal's own
 * profile e-mail; names stay empty for profile completion (as for an invitee
 * mirror); an existing mirror is reused untouched only when it is already
 * tenant-less and live. A tenant-bound, inactive or deleted mirror, a profile
 * without an e-mail, or an e-mail already held by another identity refuses, and
 * the caller writes nothing. A tenant-bound profile is outside this rule: it
 * never receives a PLATFORM grant (INV-AUTHZ-174): platform-grant issuance and
 * the bootstrap refuse it before any grant row, so nothing is written here.
 *
 * INV-TENANCY-001: every read here is predicated on the tenant-less scope
 * (`tenant_id: null`); no other tenant's row is ever read. A row of another
 * scope that already holds this id or this e-mail is found by the table's own
 * unique keys at insert time (ON CONFLICT DO NOTHING), which refuses without a
 * write, without a cross-tenant read and without aborting the transaction.
 */
export type PlatformMirrorTx = Pick<
  Prisma.TransactionClient,
  'public_users' | 'profiles'
>;

export type PlatformMirrorRefusal =
  | 'MIRROR_PROFILE_MISSING'
  | 'MIRROR_INACTIVE'
  | 'MIRROR_EMAIL_MISSING'
  | 'MIRROR_IDENTITY_HELD';

export async function ensurePlatformPrincipalMirror(
  tx: PlatformMirrorTx,
  principalId: string,
): Promise<PlatformMirrorRefusal | null> {
  const profile = await tx.profiles.findUnique({
    where: { id: principalId, tenant_id: null },
    select: { email: true },
  });
  if (!profile) return 'MIRROR_PROFILE_MISSING';
  const existing = await tx.public_users.findUnique({
    where: { id: principalId, tenant_id: null },
    select: { status: true, deleted_at: true },
  });
  if (existing) {
    if (existing.status !== 'active' || existing.deleted_at !== null)
      return 'MIRROR_INACTIVE';
    return null;
  }
  const email = profile.email?.trim().toLowerCase();
  if (!email) return 'MIRROR_EMAIL_MISSING';
  // Collision-safe insert: an id held by a tenant-bound mirror, or an e-mail
  // held by any other identity, inserts nothing and refuses (never merges).
  const { count } = await tx.public_users.createMany({
    data: [
      {
        id: principalId,
        email,
        first_name: '',
        last_name: '',
        status: 'active',
        tenant_id: null,
        deleted_at: null,
      },
    ],
    skipDuplicates: true,
  });
  return count === 1 ? null : 'MIRROR_IDENTITY_HELD';
}
