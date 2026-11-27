import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';

/** Capabilities that reach StudentsMutationsService.create without naming a school. */
const STUDENT_CREATE_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.TEACHER,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.HOD,
];

/**
 * INV-TENANCY-002: the school a new student is written under comes from the
 * role rows that authorized the write. An explicit school is returned as-is:
 * its caller (createInOrganization / createProvisioned / legacy import) has
 * already scope-checked it. A school-scoped caller gets its single school. A
 * tenant-wide or multi-school caller may use the profile's school only when
 * its own rows cover that school. Returns null when neither holds.
 */
export async function resolveCreateOrganizationId(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  profileOrganizationId: string | null,
  explicitOrganizationId?: string,
): Promise<string | null> {
  if (explicitOrganizationId) return explicitOrganizationId;
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    STUDENT_CREATE_ROLES,
  );
  if (!scope.tenantWide && scope.organizationIds.length === 1) {
    return scope.organizationIds[0];
  }
  if (
    profileOrganizationId &&
    (scope.tenantWide || scope.organizationIds.includes(profileOrganizationId))
  ) {
    return profileOrganizationId;
  }
  return null;
}
