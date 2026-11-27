import { Prisma } from '@prisma/client';

/**
 * Feature 83 FR-014: does the resolved subject exist inside this tenant (and,
 * for a school-filed case, inside that school)? A cross-tenant or absent
 * subject answers false, which the caller turns into the same non-disclosing
 * outcome as an unrelated requester. The subject may be a learner or a user.
 */
export async function subjectBelongsToTenant(
  tx: Prisma.TransactionClient,
  tenantId: string,
  subjectRef: string,
  organizationId: string | null,
): Promise<boolean> {
  const learner = await tx.students.findFirst({
    where: {
      id: subjectRef,
      tenant_id: tenantId,
      ...(organizationId ? { organization_id: organizationId } : {}),
    },
    select: { id: true },
  });
  if (learner) return true;
  if (organizationId) {
    // Staff, guardian or other user subjects belong to a school through a
    // role row in that exact school (ADR-006 leaf); no wildcard row counts.
    const member = await tx.user_roles.findFirst({
      where: {
        user_id: subjectRef,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: { id: true },
    });
    return member !== null;
  }
  const user = await tx.public_users.findFirst({
    where: { id: subjectRef, tenant_id: tenantId },
    select: { id: true },
  });
  return user !== null;
}
