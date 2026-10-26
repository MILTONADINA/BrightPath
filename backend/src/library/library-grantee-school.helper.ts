import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-TENANCY-002 — the schools a user CURRENTLY belongs to, for a shared
 * resource grant addressed to that user.
 *
 * A grant is only ever as live as its grantee's membership of the resource's
 * school: it is checked when the grant is created AND on every read, so a grant
 * to a user who later moved to a sibling school, or whose profile was
 * deactivated, stops opening the resource.
 *
 * Membership is an ACTIVE profile of the tenant plus the profile's school and
 * the schools named by the user's own role rows. A role row with no school is
 * deliberately not a wildcard here (ADR-006 decision 5): it never makes the
 * user a member of a school they were not placed in.
 *
 * Returns `null` when the user has no active profile in the tenant.
 */
export async function resolveGranteeSchoolIds(
  prisma: PrismaService,
  tenantId: string,
  granteeId: string,
): Promise<string[] | null> {
  const profile = await prisma.profiles.findFirst({
    where: {
      id: granteeId,
      tenant_id: tenantId,
      archived_at: null,
      OR: [{ status: null }, { status: 'active' }],
    },
    select: { id: true, organization_id: true },
  });
  if (!profile) return null;
  const roleRows = await prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: one user's role rows in ONE tenant, bounded
    // by (role catalogue x that user's schools); a page could drop the row that
    // carries the membership.
    where: {
      user_id: granteeId,
      tenant_id: tenantId,
      organization_id: { not: null },
    },
    select: { organization_id: true },
    distinct: ['organization_id'],
  });
  const schools = new Set<string>();
  if (typeof profile.organization_id === 'string') {
    schools.add(profile.organization_id);
  }
  for (const row of roleRows) {
    if (typeof row.organization_id === 'string')
      schools.add(row.organization_id);
  }
  return [...schools];
}
