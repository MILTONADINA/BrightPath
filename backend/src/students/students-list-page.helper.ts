import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from './enrollment-status';
import {
  STUDENTS_LIST_SELECT,
  WARDEN_STUDENT_IDENTITY_SELECT,
} from './students-list-select';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';

export interface StudentsListFilters {
  search?: string;
  status?: string;
  classId?: string;
  page?: number;
  limit?: number;
  identityOnly?: boolean;
}

type StudentsListClient = Pick<PrismaService, 'students' | '$transaction'>;

/**
 * Return one ordered page with a mutation-sensitive generation marker.
 * Native clients that materialise several offset pages must compare this
 * marker before replacing their durable directory (INV-TRUTH-007).
 */
export async function listStudentsPage(
  prisma: StudentsListClient,
  tenantId: string,
  filters: StudentsListFilters,
  organizationScope: ActorOrganizationScope,
) {
  const {
    search,
    status,
    classId,
    page = 1,
    limit = 20,
    identityOnly,
  } = filters;
  const where: Prisma.studentsWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    ...requiredOrganizationRecordScopeWhere(organizationScope),
  };
  if (search) {
    where.OR = [
      { first_name: { contains: search, mode: 'insensitive' } },
      { last_name: { contains: search, mode: 'insensitive' } },
      { admission_number: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (status) where.current_status = status;
  if (classId) {
    where.student_enrollments = {
      some: {
        class_sections: { class_id: classId },
        status: { in: ENROLLED_STATUSES },
        deleted_at: null,
      },
    };
  }

  const [students, total, newestMutation] = await prisma.$transaction(
    async (tx) =>
      Promise.all([
        tx.students.findMany({
          where,
          // PII clamp: list callers receive only the explicit safe projection.
          select: identityOnly
            ? WARDEN_STUDENT_IDENTITY_SELECT
            : STUDENTS_LIST_SELECT,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ admission_number: 'asc' }, { id: 'asc' }],
        }),
        tx.students.count({ where }),
        tx.students.findFirst({
          where,
          select: { id: true, updated_at: true },
          orderBy: [{ updated_at: 'desc' }, { id: 'desc' }],
        }),
      ]),
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
  const snapshotVersion = createHash('sha256')
    .update(
      `${total}:${newestMutation?.updated_at?.toISOString() ?? ''}:` +
        `${newestMutation?.id ?? ''}`,
    )
    .digest('hex');
  return {
    data: students,
    meta: {
      total,
      page,
      limit,
      hasMore: page * limit < total,
      snapshotVersion,
    },
  };
}
