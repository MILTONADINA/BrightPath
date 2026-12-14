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
 */
export type PlatformMirrorTx = Pick<
  Prisma.TransactionClient,
  'public_users' | 'profiles'
>;

export type PlatformMirrorRefusal =
  | 'MIRROR_TENANT_BOUND'
  | 'MIRROR_INACTIVE'
  | 'MIRROR_EMAIL_MISSING'
  | 'MIRROR_EMAIL_HELD';

export async function ensurePlatformPrincipalMirror(
  tx: PlatformMirrorTx,
  principalId: string,
): Promise<PlatformMirrorRefusal | null> {
  const profile = await tx.profiles.findUnique({
    where: { id: principalId },
    select: { tenant_id: true, email: true },
  });
  if (!profile || profile.tenant_id !== null) return null;
  // A control-plane read by primary key: existence and state only, no data out.
  const existing = await tx.public_users.findUnique({
    where: { id: principalId },
    select: { tenant_id: true, status: true, deleted_at: true },
  });
  if (existing) {
    if (existing.tenant_id !== null) return 'MIRROR_TENANT_BOUND';
    if (existing.status !== 'active' || existing.deleted_at !== null)
      return 'MIRROR_INACTIVE';
    return null;
  }
  const email = profile.email?.trim().toLowerCase();
  if (!email) return 'MIRROR_EMAIL_MISSING';
  const holder = await tx.public_users.findUnique({
    where: { email },
    select: { id: true },
  });
  if (holder) return 'MIRROR_EMAIL_HELD';
  await tx.public_users.create({
    data: {
      id: principalId,
      email,
      first_name: '',
      last_name: '',
      status: 'active',
      tenant_id: null,
      deleted_at: null,
    },
    select: { id: true },
  });
  return null;
}
