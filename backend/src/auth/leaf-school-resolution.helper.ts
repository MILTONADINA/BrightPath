import type { PrismaService } from '../prisma/prisma.service';
import { currentSchoolRoleGrants } from './role-grants/current-school-role-grants.helper';

/**
 * ADR-006 / ADR-007 §6-§7: the ONE leaf school of the request snapshot, the
 * SCHOOL(tenant_id, leaf_school_id) scope the release gate matches against
 * "the authenticated principal's durable relationship".
 *
 * The school-naming facts are the principal's `user_roles` organizations in
 * its tenant, exactly as before. A principal whose user_roles name NO school
 * (the grant-only principal: OWNER-GRANT-001 invitation acceptance and
 * BP-GRANT-ISSUE-001 write only the grant, never a user_roles row) is named
 * instead by its CURRENT SCHOOL role grants in its tenant, read through the
 * one "current school role grants" helper: ACTIVE, effective now, no
 * revocation fact, explicit tenant predicate, active unarchived leaf school.
 *
 * The server selects a leaf only when those facts name exactly one
 * organization, that organization is an active non-group organization of the
 * same tenant, and the profile (when it names one) agrees. Anything else is
 * null, and null is never a wildcard. Nothing is read from the request.
 */
export type LeafSchoolPrisma = Pick<
  PrismaService,
  | 'organizations'
  | 'access_grants'
  | 'access_grant_revocations'
  | 'platform_grant_revocations'
  | 'profiles'
>;

export interface LeafRoleRow {
  readonly organization_id: string | null;
}

export async function resolveLeafSchool(
  prisma: LeafSchoolPrisma,
  tenantId: string | null,
  principalId: string,
  profileOrganizationId: string | null,
  roleRows: readonly LeafRoleRow[],
): Promise<string | null> {
  if (!tenantId) return null;
  const labelled = [
    ...new Set(
      roleRows.map((r) => r.organization_id).filter((id): id is string => !!id),
    ),
  ];
  // Only a principal whose user_roles name no school reads the grant store:
  // every principal with a label school keeps exactly its previous leaf.
  const named =
    labelled.length > 0
      ? labelled
      : [
          ...new Set(
            (await currentSchoolRoleGrants(prisma, tenantId, principalId)).map(
              (g) => g.organizationId,
            ),
          ),
        ];
  if (named.length !== 1) return null;
  const candidate = named[0];
  if (profileOrganizationId && profileOrganizationId !== candidate) return null;
  const org = await prisma.organizations.findFirst({
    where: { id: candidate, tenant_id: tenantId },
    select: { id: true, type: true, is_active: true },
  });
  if (!org || org.is_active === false || org.type === 'group') return null;
  return org.id;
}
