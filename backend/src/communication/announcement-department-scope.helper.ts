import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeRole } from '../auth/app-roles';

const SCHOOL_WIDE_ROLES = new Set([
  'admin',
  'principal',
  'owner',
  'org_admin',
  'platform_admin',
]);

export async function announcementDepartmentScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string | undefined,
): Promise<Prisma.announcementsWhereInput> {
  if (!userId) return { department_id: null };
  const roles =
    (await prisma.user_roles.findMany({
      where: { tenant_id: tenantId, user_id: userId },
      select: { role: true },
      take: 100,
    })) ?? [];
  if (
    roles.some(({ role }) => SCHOOL_WIDE_ROLES.has(normalizeRole(role) ?? role))
  ) {
    return {};
  }
  return {
    OR: [
      { department_id: null },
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
