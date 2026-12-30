import { exactInsensitive } from '../common/exact-identifier.helper';
import type { PrismaService } from '../prisma/prisma.service';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SubjectKeyReader = Pick<PrismaService, 'students' | 'profiles'>;

/**
 * DEC-ERASURE (decided 2026-11-18): staff-opened and subject-opened rights
 * cases key on the subject's profile id so a request made twice, once through
 * the school and once self-service, merges into one case.
 *
 * Staff type the identifier the requester gave (feature 83 FR-012/US-83.7):
 * a learner id, an admission number, an email or a profile id. When it names
 * exactly one person in this tenant who has a profile, the key is that profile
 * id (the same key POST /gdpr/me/data-erasure uses); otherwise the claim itself
 * is the key. Resolution never changes the acknowledgement, so intake stays
 * identity-opaque.
 */
export async function resolveSubjectKey(
  prisma: SubjectKeyReader,
  tenantId: string,
  claimedSubject: string,
): Promise<string> {
  const claim = claimedSubject.trim();
  if (UUID_RE.test(claim)) {
    const learner = await prisma.students.findFirst({
      where: { id: claim, tenant_id: tenantId, profile_id: { not: null } },
      select: { profile_id: true },
    });
    return learner?.profile_id ?? claim;
  }
  if (claim.includes('@')) {
    const profiles = await prisma.profiles.findMany({
      where: {
        tenant_id: tenantId,
        email: exactInsensitive(claim),
      },
      select: { id: true },
      take: 2,
    });
    return profiles.length === 1 ? profiles[0].id : claim;
  }
  const learner = await prisma.students.findFirst({
    where: {
      tenant_id: tenantId,
      admission_number: claim,
      profile_id: { not: null },
    },
    select: { profile_id: true },
  });
  return learner?.profile_id ?? claim;
}
