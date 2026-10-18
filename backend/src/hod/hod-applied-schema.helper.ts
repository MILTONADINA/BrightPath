import { Prisma } from '@prisma/client';
import {
  DEPARTMENTS_UNAPPLIED_OMIT,
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';

/** Fail closed for HOD behavior whose authority columns are not deployed yet. */
export function requireHodAppliedSchema<T>(
  feature: string,
  run: () => Promise<T>,
): Promise<T> {
  return requireAppliedSchema(
    feature,
    PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
    run,
  );
}

/** Department projection shared by HOD reads on the applied schema. */
export function findAppliedHodDepartment(
  prisma: PrismaService,
  where: Prisma.departmentsWhereInput,
) {
  return prisma.departments.findFirst({
    where,
    omit: DEPARTMENTS_UNAPPLIED_OMIT,
  });
}

export function findAppliedDelegations(
  prisma: PrismaService,
  departmentId: string,
  tenantId: string,
  activeOnly = false,
) {
  return requireHodAppliedSchema('Department delegations', () =>
    prisma.department_delegations.findMany({
      where: {
        department_id: departmentId,
        tenant_id: tenantId,
        ...(activeOnly ? { is_active: true } : {}),
      },
      orderBy: activeOnly ? { start_date: 'desc' } : { created_at: 'desc' },
      take: 100,
    }),
  );
}

export function findAppliedDelegation(
  prisma: PrismaService,
  id: string,
  tenantId: string,
) {
  return requireHodAppliedSchema('Department delegations', () =>
    prisma.department_delegations.findFirst({
      where: { id, tenant_id: tenantId },
    }),
  );
}

export function findAppliedDepartmentSubjects(
  prisma: PrismaService,
  departmentId: string,
  tenantId: string,
) {
  return requireHodAppliedSchema('Department subjects', () =>
    prisma.subjects.findMany({
      where: { tenant_id: tenantId, department_id: departmentId },
      orderBy: { name: 'asc' },
      take: 100,
    }),
  );
}
