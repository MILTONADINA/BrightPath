import { PrismaService } from '../../prisma/prisma.service';
import { holdsTenantMembership } from './tenant-membership.helper';

/** Who committed a register: a stable reference and a name, nothing else. */
export interface CommittedActor {
  person_id: string;
  display_name: string | null;
}

/**
 * The committer stored on the commit row (feature-31, J045). The name is read
 * under the caller's tenant predicate (service_role bypasses RLS) and is null
 * when no profile of this tenant holds one, or the person has left the tenant:
 * a staff exit keeps profiles.tenant_id, so the account must also not be
 * archived and must still hold membership. There is deliberately no school
 * predicate here: a profile's school is the person's current context, so it
 * would hide staff who moved; school scope is enforced on the commit row.
 */
export async function committedActor(
  prisma: PrismaService,
  tenantId: string,
  personId: string,
): Promise<CommittedActor> {
  const profile = await prisma.profiles.findFirst({
    where: { id: personId, tenant_id: tenantId },
    select: { full_name: true, status: true },
  });
  const name =
    profile?.status === 'archived' ? undefined : profile?.full_name?.trim();
  const shown =
    !!name && (await holdsTenantMembership(prisma, tenantId, personId));
  return { person_id: personId, display_name: shown ? name : null };
}
