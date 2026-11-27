import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

export function requireHealthScope(
  scope: ActorOrganizationScope | undefined,
): ActorOrganizationScope {
  if (!scope) {
    throw new ForbiddenException('Health organization scope is required');
  }
  return scope;
}

export function healthStudentWhere(
  tenantId: string,
  scopeValue: ActorOrganizationScope | undefined,
): Prisma.studentsWhereInput {
  const scope = requireHealthScope(scopeValue);
  return {
    tenant_id: tenantId,
    deleted_at: null,
    ...(scope.tenantWide
      ? {}
      : { organization_id: { in: scope.organizationIds } }),
  };
}

export async function assertHealthStudentAccess(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  scope: ActorOrganizationScope | undefined,
): Promise<{ organizationId: string }> {
  const student = await prisma.students.findFirst({
    where: { id: studentId, ...healthStudentWhere(tenantId, scope) },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  return { organizationId: student.organization_id };
}

export function healthOrganizationSql(
  scopeValue: ActorOrganizationScope | undefined,
): Prisma.Sql {
  const scope = requireHealthScope(scopeValue);
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND s.organization_id IN (${Prisma.join(
    scope.organizationIds,
  )})`;
}
