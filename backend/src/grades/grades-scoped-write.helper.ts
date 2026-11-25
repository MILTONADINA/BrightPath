import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertGradeMutated } from './grade-lock.helper';
import { logGradeMutation } from './grade-audit.helper';
import { gradeRowSchoolWhere } from './grades-read-authorization.helper';
import { publishGradeCas, publishGradesBulkCas } from './grades-publish.helper';

/**
 * FR-016 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): the school-scoped grade
 * write surface.
 *
 * Every read/update/delete/publish below predicates the grade ROW's tenant AND
 * its own school leaf. The caller's staff school scope is resolved once per
 * request; a server-side caller without a user id keeps the tenant probe only
 * (the route callers always supply one).
 */
export async function gradeWriteScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  userId?: string,
): Promise<Prisma.gradesWhereInput> {
  return userId ? gradeRowSchoolWhere(prisma, tenantId, userId) : {};
}

/** One grade inside tenant AND the caller's school scope, or RESOURCE_NOT_FOUND. */
export async function findScopedGradeOrThrow(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: Prisma.gradesWhereInput = {},
) {
  const grade = await prisma.grades.findFirst({
    where: { deleted_at: null, id, tenant_id: tenantId, ...scope },
  });
  if (!grade)
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      `Grade with ID ${id} not found`,
      { gradeId: id },
    );
  return grade;
}

/** Publish one grade: 404 outside the caller's school, then the CAS verify. */
export async function publishScopedGrade(
  prisma: PrismaService,
  audit: AuditService,
  id: string,
  tenantId: string,
  userId: string,
) {
  const scope = await gradeWriteScopeWhere(prisma, tenantId, userId);
  await findScopedGradeOrThrow(prisma, id, tenantId, scope);
  await publishGradeCas(prisma, audit, id, tenantId, userId, scope);
  return findScopedGradeOrThrow(prisma, id, tenantId, scope);
}

export async function publishScopedGradesBulk(
  prisma: PrismaService,
  audit: AuditService,
  ids: string[],
  tenantId: string,
  userId: string,
) {
  return publishGradesBulkCas(
    prisma,
    audit,
    ids,
    tenantId,
    userId,
    await gradeWriteScopeWhere(prisma, tenantId, userId),
  );
}

export async function softDeleteScopedGrade(
  prisma: PrismaService,
  audit: AuditService,
  id: string,
  tenantId: string,
  userId?: string,
) {
  const scope = await gradeWriteScopeWhere(prisma, tenantId, userId);
  await findScopedGradeOrThrow(prisma, id, tenantId, scope);
  // Compare-and-set on verified_at: a concurrent publish can't be raced past
  // (a verified grade is immutable, delete included).
  const res = await prisma.grades.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      verified_at: null,
      ...scope,
    },
    data: { deleted_at: new Date() },
  });
  assertGradeMutated(res.count, id, 'deleted');
  logGradeMutation(audit, tenantId, userId, 'DELETE', id, {});
  return res;
}
