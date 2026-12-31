import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { LIVE_KEYSET } from '../common/dto/keyset-list-mode.dto';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { FinanceStudentPaginationQueryDto } from './dto/finance-student-pagination-query.dto';
import { studentOrganizationWhere } from './finance-organization-scope.helper';
import { getStudentStatementSnapshot } from './finance-student-statement.helper';
import { financeForbidden } from './finance-refusal';

/** Grant-only statement entry points never infer authority from a profile or label. */
function requireSchoolScope(
  tenantId: string,
  scope: ActorOrganizationScope,
): void {
  requireTenantId(tenantId);
  if (scope.tenantWide || scope.organizationIds.length === 0) {
    throw financeForbidden('A statement school grant is required');
  }
}

export async function getGrantedStudentStatement(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  scope: ActorOrganizationScope,
) {
  requireSchoolScope(tenantId, scope);
  // A foreign or missing learner is an opaque 404, not an empty statement.
  const student = await prisma.students.findFirst({
    where: {
      id: studentId,
      tenant_id: tenantId,
      deleted_at: null,
      organization_id: { in: scope.organizationIds },
    },
    select: { id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  return getStudentStatementSnapshot(prisma, tenantId, studentId, scope);
}

export async function listGrantedStatementStudents(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: FinanceStudentPaginationQueryDto,
) {
  requireSchoolScope(tenantId, scope);
  const limit = Math.min(Math.max(1, query.limit ?? 100), 100);
  const schoolId = query.school_id?.toLowerCase();
  const where: Prisma.studentsWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    organization_id: { in: scope.organizationIds },
    ...studentOrganizationWhere(scope, tenantId),
    // The guard has admitted this name. Narrow in the source query, including
    // a schools-profile id, without rereading the guard's school resolution.
    ...(schoolId
      ? {
          OR: [
            { organization_id: schoolId },
            {
              organizations: {
                is: {
                  tenant_id: tenantId,
                  schools: { is: { id: schoolId, tenant_id: tenantId } },
                },
              },
            },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.students.findMany({
      where,
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      select: {
        id: true,
        organization_id: true,
        admission_number: true,
        first_name: true,
        last_name: true,
        created_at: true,
        profiles: { select: { full_name: true, email: true } },
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    }),
    prisma.students.count({ where }),
  ]);
  const page = toCursorPage(rows, limit, total);
  return {
    data: page.data.map((row) => ({
      id: row.id,
      admission_number: row.admission_number,
      profiles: {
        full_name:
          row.profiles?.full_name ?? `${row.first_name} ${row.last_name}`,
        email: row.profiles?.email ?? '',
        school_id: row.profiles ? row.organization_id : null,
      },
    })),
    meta: page.meta,
    pagination: LIVE_KEYSET,
  };
}
