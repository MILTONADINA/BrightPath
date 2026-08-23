import { PrismaService } from '../prisma/prisma.service';
import { DEPARTMENTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import {
  findAuthorizedDepartmentIds,
  resolveCallerStaffId,
} from './hod-headship';

export async function findCallerHodDepartment(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  roles?: string[],
) {
  const staffId = await resolveCallerStaffId(prisma, userId, tenantId);
  if (staffId) {
    const headed = await prisma.departments.findFirst({
      where: { tenant_id: tenantId, head_of_department_id: staffId },
      omit: DEPARTMENTS_UNAPPLIED_OMIT,
    });
    if (headed) return headed;
  }
  if (!(roles ?? []).includes('teacher')) return null;
  const [departmentId] = await findAuthorizedDepartmentIds(
    prisma,
    tenantId,
    userId,
    'verify_grades',
  );
  return departmentId
    ? prisma.departments.findFirst({
        where: { id: departmentId, tenant_id: tenantId },
        omit: DEPARTMENTS_UNAPPLIED_OMIT,
      })
    : null;
}

export async function resolveHodCapabilities(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
) {
  const departmentIds = await findAuthorizedDepartmentIds(
    prisma,
    tenantId,
    userId,
    'verify_grades',
  );
  return { verifyGrades: departmentIds.length > 0, departmentIds };
}
