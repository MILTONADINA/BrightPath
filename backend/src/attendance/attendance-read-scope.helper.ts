import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { normalizeRole } from '../auth/app-roles';
import {
  type ActorRoleRow,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ATTENDANCE_STAFF_READ_ROLES } from './attendance-access';

const SCHOOL_READ_ROLES = new Set([
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'senior_master',
  'owner',
  'org_admin',
  'platform_admin',
]);

/** Canonical class predicate pairing each attendance role row with its school. */
export async function attendanceClassReadWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly string[] = [],
  roleRowsSnapshot?: readonly ActorRoleRow[],
): Promise<Prisma.classesWhereInput> {
  const requested = new Set(
    roles
      .map((role) => normalizeRole(role))
      .filter((role): role is NonNullable<typeof role> => role !== null),
  );
  const roleRows = roleRowsAuthorizingCapabilities(
    roleRowsSnapshot ?? (await resolveActorRoleRows(prisma, tenantId, userId)),
    ATTENDANCE_STAFF_READ_ROLES,
  ).filter((row) => {
    const role = normalizeRole(row.role);
    return role !== null && (requested.size === 0 || requested.has(role));
  });
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: userId }, { profile_id: userId }],
    },
    select: { id: true },
  });
  const branches: Prisma.classesWhereInput[] = [];
  for (const row of roleRows) {
    const role = normalizeRole(row.role);
    if (!role) continue;
    const organization = row.organization_id
      ? { organization_id: row.organization_id }
      : {};
    if (SCHOOL_READ_ROLES.has(role)) {
      branches.push(organization);
      continue;
    }
    branches.push({
      ...organization,
      OR: [
        ...(staff ? [{ class_teacher_id: staff.id }] : []),
        {
          class_sections: {
            some: {
              tenant_id: tenantId,
              OR: [
                ...(staff ? [{ class_teacher_id: staff.id }] : []),
                {
                  class_subjects: {
                    some: { tenant_id: tenantId, teacher_id: userId },
                  },
                },
              ],
            },
          },
        },
      ],
    });
  }
  return {
    tenant_id: tenantId,
    OR: branches.length ? branches : [{ id: { in: [] } }],
  };
}

export async function attendanceRecordReadWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly string[] = [],
): Promise<Prisma.attendance_recordsWhereInput> {
  return {
    tenant_id: tenantId,
    classes: {
      is: await attendanceClassReadWhere(prisma, tenantId, userId, roles),
    },
  };
}

export async function assertAttendanceClassReadable(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  classId: string,
  roles: readonly string[] = [],
): Promise<void> {
  const found = await prisma.classes.findFirst({
    where: {
      id: classId,
      ...(await attendanceClassReadWhere(prisma, tenantId, userId, roles)),
    },
    select: { id: true },
  });
  if (!found)
    throw new ForbiddenException('Attendance class is outside your scope');
}
