import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeRole } from '../auth/app-roles';

// INV-AUTHZ-350: the read below is inside one tenant, where a platform label is
// no authority.
const SCHOOL_WIDE_ROLES = new Set(['admin', 'principal', 'owner', 'org_admin']);

export async function announcementDepartmentScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string | undefined,
): Promise<Prisma.announcementsWhereInput> {
  if (!userId) return { department_id: null };
  const roles =
    (await prisma.user_roles.findMany({
      // INV-TRUTH-004: school-wide authorization must inspect the caller's
      // complete tenant role set; a cap could hide the granting role and make
      // a genuinely school-wide caller appear department-scoped.
      where: { tenant_id: tenantId, user_id: userId },
      select: { role: true, organization_id: true },
      // prisma-scan-allow-unbounded: every role held by this one tenant user is
      // authoritative for the school-wide/dept-scoped decision.
    })) ?? [];
  const schoolWide = roles.filter(({ role }) =>
    SCHOOL_WIDE_ROLES.has(normalizeRole(role) ?? role),
  );
  if (schoolWide.some(({ organization_id }) => organization_id == null)) {
    return {};
  }
  const organizationIds = [
    ...new Set(
      schoolWide.flatMap(({ organization_id }) =>
        organization_id ? [organization_id] : [],
      ),
    ),
  ];
  return {
    OR: [
      { department_id: null },
      ...(organizationIds.length
        ? [{ departments: { organization_id: { in: organizationIds } } }]
        : []),
      {
        announcement_department_recipients: {
          some: { tenant_id: tenantId, user_id: userId },
        },
      },
    ],
  };
}

export function mergeAnnouncementDepartmentScope(
  audience: Prisma.announcementsWhereInput,
  departmentScope: Prisma.announcementsWhereInput,
): Prisma.announcementsWhereInput {
  if (Object.keys(departmentScope).length === 0) return audience;
  const existing = audience.AND
    ? Array.isArray(audience.AND)
      ? audience.AND
      : [audience.AND]
    : [];
  return { ...audience, AND: [...existing, departmentScope] };
}
