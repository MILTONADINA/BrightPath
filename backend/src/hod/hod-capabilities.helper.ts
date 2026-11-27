import { PrismaService } from '../prisma/prisma.service';
import { DEPARTMENTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { ConflictException } from '@nestjs/common';
import { normalizeRole } from '../auth/app-roles';
import {
  type ActorRoleRow,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import {
  findAuthorizedDepartmentIds,
  findPrivilegedBootstrapDepartment,
  resolveCallerStaffId,
} from './hod-headship';

export async function findCallerHodDepartment(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  roles?: string[],
  roleRows: readonly ActorRoleRow[] = [],
) {
  const routeScope = scopeFromRoleRows(roleRows);
  const staffId = await resolveCallerStaffId(prisma, userId, tenantId);
  if (staffId) {
    const headed = await prisma.departments.findMany({
      where: {
        tenant_id: tenantId,
        head_of_department_id: staffId,
        ...(routeScope.tenantWide
          ? {}
          : { organization_id: { in: routeScope.organizationIds } }),
      },
      omit: DEPARTMENTS_UNAPPLIED_OMIT,
      orderBy: { id: 'asc' },
      take: 2,
    });
    if (headed.length > 1) {
      throw new ConflictException(
        'Multiple departments are available; select a department explicitly',
      );
    }
    if (headed[0]) return headed[0];
  }

  const privileged = await findPrivilegedBootstrapDepartment(
    prisma,
    tenantId,
    roleRows,
  );
  if (privileged) return privileged;

  const canUseDelegation = roleRows.some(
    ({ role }) => normalizeRole(role) === 'teacher',
  );
  if (!canUseDelegation && !(roles ?? []).includes('teacher')) return null;
  const departmentIds = await findAuthorizedDepartmentIds(
    prisma,
    tenantId,
    userId,
    'verify_grades',
    roleRows,
  );
  if (departmentIds.length > 1) {
    throw new ConflictException(
      'Multiple departments are available; select a department explicitly',
    );
  }
  return departmentIds[0]
    ? prisma.departments.findFirst({
        where: { id: departmentIds[0], tenant_id: tenantId },
        omit: DEPARTMENTS_UNAPPLIED_OMIT,
      })
    : null;
}

export async function resolveHodCapabilities(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  roleRows: readonly ActorRoleRow[] = [],
) {
  const departmentIds = await findAuthorizedDepartmentIds(
    prisma,
    tenantId,
    userId,
    'verify_grades',
    roleRows,
  );
  return { verifyGrades: departmentIds.length > 0, departmentIds };
}
