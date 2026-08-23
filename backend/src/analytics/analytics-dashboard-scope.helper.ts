import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Trusted dashboard scope derived from the authenticated caller's profile. */
export interface AnalyticsDashboardScope {
  tenantId: string;
  organizationId: string | null;
}

export async function resolveAnalyticsDashboardScope(
  prisma: PrismaService,
  authenticatedUserId: string,
): Promise<AnalyticsDashboardScope> {
  const profile = await prisma.profiles.findUnique({
    where: { id: authenticatedUserId },
    select: { tenant_id: true, organization_id: true, school_id: true },
  });
  return {
    tenantId: profile?.tenant_id ?? '',
    organizationId: profile?.organization_id ?? profile?.school_id ?? null,
  };
}

/** Direct organization_id predicate for school-owned models. */
export function dashboardOrganizationWhere(organizationId: string | null): {
  organization_id?: string;
} {
  return organizationId ? { organization_id: organizationId } : {};
}

/**
 * Invitations are in an expand/contract window: organization_id is canonical,
 * while older rows may still carry only school_id.
 */
export function dashboardInvitationOrganizationWhere(
  organizationId: string | null,
): Prisma.user_invitations_v2WhereInput {
  if (!organizationId) return {};
  return {
    OR: [
      { organization_id: organizationId },
      { organization_id: null, school_id: organizationId },
    ],
  };
}

/** attendance_entries reaches its school through record -> class. */
export function dashboardAttendanceOrganizationWhere(
  organizationId: string | null,
): Prisma.attendance_entriesWhereInput {
  return organizationId
    ? { attendance_records: { classes: { organization_id: organizationId } } }
    : {};
}

/** grades has no organization_id; its student has the authoritative school. */
export function dashboardGradeOrganizationWhere(
  organizationId: string | null,
): Prisma.gradesWhereInput {
  return organizationId
    ? { students: { organization_id: organizationId } }
    : {};
}
