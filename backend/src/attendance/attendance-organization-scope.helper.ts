import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * INV-TENANCY-003 — a school-scoped LABEL must be a school-scoped FIGURE.
 *
 * `GET /attendance/stats/school` is documented as "school-wide attendance
 * statistics" and `GET /attendance/trends` as "school-wide attendance trends",
 * but both aggregated every register in the TENANT. `attendance_records` carries
 * no `organization_id` of its own — it carries `class_id`, and `classes`
 * .organization_id is NOT NULL, so the school predicate is reachable through the
 * class and simply was not applied. On a two-school tenant the school-A
 * principal's Present/Absent/Rate cards and 7-day trend line silently blended
 * school B's registers into school A's figure.
 *
 * The school a figure is labelled with is the caller's own school context
 * (`profiles.organization_id`, with the pre-rename `school_id` as the
 * compatibility fallback — see migration 20260504170000). A profile with NO
 * school context is accepted only when the tenant has exactly one organization;
 * a multi-school tenant must never silently relabel its tenant total as a
 * school total.
 */
export interface AttendanceOrganizationScope {
  tenantId: string;
  organizationId: string;
}

export async function resolveAttendanceScope(
  prisma: PrismaService,
  userId: string,
  missingTenantMessage: string,
  roleScope?: ActorOrganizationScope,
): Promise<AttendanceOrganizationScope> {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true, organization_id: true, school_id: true },
  });
  if (!user || !user.tenant_id)
    throw new ForbiddenException(missingTenantMessage);
  const profileOrganizationId = user.organization_id ?? user.school_id;
  if (roleScope && !roleScope.tenantWide) {
    // A profile school the route-authorizing role does not cover is refused,
    // never replaced by the role's school (ADR-006; same refusal as the
    // attendance policy/session path).
    if (profileOrganizationId) {
      if (roleScope.organizationIds.includes(profileOrganizationId)) {
        return {
          tenantId: user.tenant_id,
          organizationId: profileOrganizationId,
        };
      }
      throw new ForbiddenException(
        'Your profile school is not one your role authorizes for attendance',
      );
    }
    if (roleScope.organizationIds.length === 1) {
      return {
        tenantId: user.tenant_id,
        organizationId: roleScope.organizationIds[0],
      };
    }
    throw new ForbiddenException(
      'An authorized school context is required for school-wide attendance figures',
    );
  }
  if (profileOrganizationId) {
    return { tenantId: user.tenant_id, organizationId: profileOrganizationId };
  }
  const organizations = await prisma.organizations.findMany({
    where: { tenant_id: user.tenant_id, is_active: true },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: 2,
  });
  if (organizations.length !== 1) {
    throw new ForbiddenException(
      'A school context is required for school-wide attendance figures',
    );
  }
  return { tenantId: user.tenant_id, organizationId: organizations[0].id };
}

/**
 * Prisma WHERE fragment for `attendance_records`: the register's own school
 * leaf (FR-016, 20261126130000) AND its class's school, so a register whose
 * stamped leaf disagrees with its class is never counted for either school.
 */
export function attendanceRecordOrganizationWhere(
  organizationId: string,
): Prisma.attendance_recordsWhereInput {
  return {
    organization_id: organizationId,
    classes: { organization_id: organizationId },
  };
}

/**
 * The same predicate for the raw trend aggregate, which joins
 * `attendance_records AS r` and `attendance_entries AS e`.
 */
export function attendanceOrganizationSqlFilter(
  organizationId: string,
): Prisma.Sql {
  return Prisma.sql`AND r.organization_id = ${organizationId}::uuid
          AND e.organization_id = r.organization_id
          AND EXISTS (
          SELECT 1 FROM public.classes c
          WHERE c.id = r.class_id
            AND c.organization_id = r.organization_id
        )`;
}
