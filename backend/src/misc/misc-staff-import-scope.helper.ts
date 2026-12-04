import { NotFoundException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { getStaffRoles } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';

/** Employment states that still count as a membership of the school. */
const ACTIVE_EMPLOYMENT = ['active', 'probation', 'on_leave'];

/**
 * SEC-010: the school predicate for tables that carry `organization_id` with a
 * legacy `school_id` fallback (profiles, departments). A caller with no school
 * authority matches nothing (`in: []`); it is never widened to the tenant.
 */
export function organizationOrLegacySchoolWhere(
  scope: ActorOrganizationScope,
): Record<string, unknown> {
  if (scope.tenantWide) return {};
  return {
    OR: [
      { organization_id: { in: scope.organizationIds } },
      { organization_id: null, school_id: { in: scope.organizationIds } },
    ],
  };
}

/** The department of exactly one school (organization_id, else legacy school_id). */
export function departmentInOrganizationWhere(
  organizationId: string,
): Record<string, unknown> {
  return {
    OR: [
      { organization_id: organizationId },
      { organization_id: null, school_id: organizationId },
    ],
  };
}

export interface StaffRecordTarget {
  organizationId: string | null;
  /** The live, active staff row of the profile in that school, if any. */
  staffId: string | null;
}

/**
 * Resolve the profile a staff record may be written for. The profile must be
 * in the caller's tenant AND inside the caller's school scope, and must hold
 * an active staff membership in its school: an active staff row, or a staff
 * role row. Anything else is the same 404 as an unknown profile.
 */
export async function resolveStaffRecordTarget(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  profileId: string,
): Promise<StaffRecordTarget> {
  const notFound = () => new NotFoundException('Profile not found in tenant');
  const profile = await prisma.profiles.findFirst({
    where: {
      id: profileId,
      tenant_id: tenantId,
      AND: [organizationOrLegacySchoolWhere(scope)],
    },
    select: { organization_id: true, school_id: true },
  });
  if (!profile) throw notFound();
  const organizationId = profile.organization_id ?? profile.school_id ?? null;
  if (!organizationId) return { organizationId: null, staffId: null };

  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      user_id: profileId,
      deleted_at: null,
      employment_status: { in: ACTIVE_EMPLOYMENT },
      organization_id: organizationId,
      AND: [requiredOrganizationRecordScopeWhere(scope)],
    },
    select: { id: true },
  });
  if (staff) return { organizationId, staffId: staff.id };

  const role = await prisma.user_roles.findFirst({
    where: {
      tenant_id: tenantId,
      user_id: profileId,
      role: { in: getStaffRoles() },
      OR: [{ organization_id: organizationId }, { organization_id: null }],
    },
    select: { id: true },
  });
  if (!role) throw notFound();
  return { organizationId, staffId: null };
}
