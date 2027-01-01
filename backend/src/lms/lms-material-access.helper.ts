import { requireActorId } from '../common/require-actor-id';
import type { Prisma } from '@prisma/client';
import { APP_ROLES, type AppRole } from '../auth/app-roles';

import {
  enrolledAudience,
  type MaterialAudience,
} from './lms-material-audience.helper';
import { guardianApprovals } from './lms-guardian-grant.helper';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';

/**
 * FR-009: learners (and granted guardians) read only material whose current
 * publication version is `published`. The coarse visibility switch is no longer
 * read on this path.
 */
export const PUBLISHED_MATERIAL_WHERE = {
  publication_state: 'published',
} as const;

export type { MaterialAudience };

const MATERIAL_STAFF_ROLES = new Set<AppRole>(LMS_MATERIAL_AUTHOR_ROLES);

export function hasTenantMaterialAccess(roles: AppRole[]): boolean {
  return roles.some((role) => MATERIAL_STAFF_ROLES.has(role));
}

async function learnerStudentIds(
  prisma: Prisma.TransactionClient,
  userId: string,
  tenantId: string,
  roles: AppRole[],
): Promise<string[]> {
  if (roles.includes(APP_ROLES.STUDENT)) {
    const student = await prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    return student ? [student.id] : [];
  }
  // FR-003: a guardian is never a learner here. Guardian access is a separate,
  // grant-based path (lms-guardian-grant.helper.ts), denied unless the profile
  // enables it and an exact publication grant exists.
  return [];
}

/** Null means tenant-wide staff access; an array is the learner class allowlist. */
export async function resolveMaterialClassIdsForCaller(
  prisma: Prisma.TransactionClient,
  userId: string | undefined,
  tenantId: string,
  roles: AppRole[],
): Promise<string[] | null> {
  if (hasTenantMaterialAccess(roles)) return null;
  if (!userId) return [];

  const studentIds = await learnerStudentIds(prisma, userId, tenantId, roles);
  return (await enrolledAudience(prisma, tenantId, studentIds)).classIds;
}

/** Resolve both secondary-class and tertiary-course learner audiences. */
export async function resolveMaterialAudienceForCaller(
  prisma: Prisma.TransactionClient,
  userId: string | undefined,
  tenantId: string,
  roles: AppRole[],
): Promise<MaterialAudience | null> {
  if (hasTenantMaterialAccess(roles)) return null;
  if (!userId) return { classIds: [], courseIds: [] };

  const studentIds = await learnerStudentIds(prisma, userId, tenantId, roles);
  return enrolledAudience(prisma, tenantId, studentIds);
}

export function materialAudienceWhere(
  audience: MaterialAudience,
): Prisma.course_materialsWhereInput[] {
  return [
    ...(audience.classIds.length
      ? [{ class_id: { in: audience.classIds } }]
      : []),
    ...(audience.courseIds.length
      ? [{ class_id: null, course_id: { in: audience.courseIds } }]
      : []),
  ];
}

/**
 * Access branches for a caller who may be staff in one school and a learner in
 * another. Staff authority stays paired with its own role row; the learner
 * branch remains published-only instead of being widened by an unrelated role.
 */
export async function materialAccessWhereForCaller(
  prisma: Prisma.TransactionClient,
  userId: string | undefined,
  tenantId: string,
  roles: AppRole[],
  staffCapabilityRoles: readonly string[] = LMS_MATERIAL_AUTHOR_ROLES,
  projection: 'full-row' | 'redacted-detail' = 'full-row',
): Promise<Prisma.course_materialsWhereInput[]> {
  const branches: Prisma.course_materialsWhereInput[] = [];
  if (hasTenantMaterialAccess(roles)) {
    const scope = await resolveActorCapabilityOrganizationScope(
      prisma,
      tenantId,
      requireActorId(userId),
      staffCapabilityRoles,
    );
    if (scope.tenantWide) return [{}];
    if (scope.organizationIds.length > 0) {
      branches.push({ organization_id: { in: scope.organizationIds } });
    }
  }
  if (userId && roles.includes(APP_ROLES.STUDENT)) {
    const studentIds = await learnerStudentIds(prisma, userId, tenantId, roles);
    const audience = await enrolledAudience(prisma, tenantId, studentIds);
    for (const target of materialAudienceWhere(audience)) {
      branches.push({ AND: [target, PUBLISHED_MATERIAL_WHERE] });
    }
  }
  if (userId && roles.includes(APP_ROLES.PARENT)) {
    const granted = await guardianApprovals(prisma, tenantId, userId);
    for (const [id, approval] of granted) {
      if (projection === 'full-row' && approval.projection !== 'content')
        continue;
      if (!Number.isInteger(approval.publication_version_no)) continue;
      branches.push({
        AND: [
          {
            id: { in: [id] },
            organization_id: approval.organization_id,
            publication_version_no: approval.publication_version_no,
          },
          PUBLISHED_MATERIAL_WHERE,
        ],
      });
    }
  }
  return branches;
}

/** Predicate used by progress writes so a tenant UUID alone never grants access. */
export async function studentAccessibleMaterialWhere(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
  materialId: string,
): Promise<Prisma.course_materialsWhereInput | null> {
  const audience = await enrolledAudience(prisma, tenantId, [studentId]);
  const allowed = materialAudienceWhere(audience);
  if (allowed.length === 0) return null;
  return {
    id: materialId,
    tenant_id: tenantId,
    OR: allowed,
    ...PUBLISHED_MATERIAL_WHERE,
  };
}
