import type { Prisma } from '@prisma/client';

const USER_NAME_MAX = 100;

type MirrorTx = Pick<Prisma.TransactionClient, 'public_users' | 'profiles'>;

function truncateCodePoints(value: string): string {
  return [...value].slice(0, USER_NAME_MAX).join('');
}

/**
 * US-21.3: an invitee created by the setup ceremony has an auth identity and a
 * profile but no public.users mirror, and every public-domain write that names
 * the actor (audit_logs.user_id, created_by columns) references that mirror.
 * Inside the acceptance transaction, create it from the invitee's own profile
 * in the invitation's tenant, so the acceptance and every later staff action
 * have a valid actor.
 *
 * Nothing is fabricated: the e-mail is the profile's own, and names come from
 * the profile's full_name when present, otherwise they stay empty for profile
 * completion. An existing mirror in this tenant is reused untouched; a mirror
 * in another tenant, or another identity already holding the e-mail, is never
 * rehomed or merged (no lookup by contact, FR-010); the audit actor is then null, as in
 * ensureInvitationPublicUser (onboarding).
 */
export async function ensureAcceptedInviteeMirror(
  tx: MirrorTx,
  subjectId: string,
  tenantId: string,
): Promise<string | null> {
  // service_role bypasses RLS, so the tenant is in the same predicate as the
  // id: another tenant's row is never read. A mirror held by another tenant is
  // still never rehomed: its primary key makes the insert below a no-op.
  const existing = await tx.public_users.findFirst({
    where: { id: subjectId, tenant_id: tenantId },
    select: { id: true },
  });
  if (existing) return subjectId;

  const profile = await tx.profiles.findFirst({
    where: { id: subjectId, tenant_id: tenantId },
    select: { email: true, full_name: true, phone: true },
  });
  const email = profile?.email?.trim().toLowerCase();
  if (!profile || !email) return null;

  const [firstName = '', ...rest] = (profile.full_name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  // ON CONFLICT DO NOTHING: an e-mail already held by another identity, or
  // this id already mirrored in another tenant, is never merged, rehomed or
  // used as a lookup key (FR-010), and a failed insert would
  // abort the surrounding transaction; zero rows written means a null actor.
  const written = await tx.public_users.createMany({
    skipDuplicates: true,
    data: {
      id: subjectId,
      tenant_id: tenantId,
      email,
      phone: profile.phone ?? null,
      first_name: truncateCodePoints(firstName),
      last_name: truncateCodePoints(rest.join(' ')),
    },
  });
  return written.count === 1 ? subjectId : null;
}
