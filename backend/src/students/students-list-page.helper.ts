import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { cohortListMeta } from '../common/list-snapshot.helper';
import { ENROLLED_STATUSES } from './enrollment-status';
import {
  STUDENTS_LIST_SELECT,
  WARDEN_STUDENT_IDENTITY_SELECT,
} from './students-list-select';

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
 * `readScope` is the caller's school/teaching predicate
 * (`studentListScopeWhere`, INV-TENANCY-013); it has no default.
 * Return one ordered page with a mutation-sensitive generation marker.
 * Native clients that materialise several offset pages must compare this
 * marker before replacing their durable directory (INV-TRUTH-007).
 */
export async function listStudentsPage(
  prisma: StudentsListClient,
  tenantId: string,
  filters: StudentsListFilters,
  readScope: Prisma.studentsWhereInput,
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
    ...readScope,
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
        tenant_id: tenantId,
        class_sections: { tenant_id: tenantId, class_id: classId },
        status: { in: ENROLLED_STATUSES },
        deleted_at: null,
      },
    };
  }

  // FR-001/FR-002: the school predicate is inside `where` before skip/take/count;
  // rows, the cohort count and the snapshot instant come from ONE REPEATABLE READ
  // transaction (O-52-3: SNAPSHOT is the only completeness this total claims).
  const snapshot = await prisma.$transaction(
    async (tx) => {
      const [{ now }] = await tx.$queryRaw<
        Array<{ now: Date }>
      >`SELECT now() AS now`;
      const [students, total, newestMutation] = await Promise.all([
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
      ]);
      return {
        students,
        total,
        newestMutation,
        asOf: new Date(now).toISOString(),
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
  const { students, total, newestMutation, asOf } = snapshot;
  const snapshotVersion = createHash('sha256')
    .update(
      `${total}:${newestMutation?.updated_at?.toISOString() ?? ''}:` +
        `${newestMutation?.id ?? ''}`,
    )
    .digest('hex');
  return {
    data: students,
    meta: {
      ...cohortListMeta({
        page,
        limit,
        cohortTotal: total,
        pageCount: students.length,
        asOf,
        scope: {
          tenant_id: tenantId,
          read_scope: readScope,
          filters: {
            search: search ?? null,
            status: status ?? null,
            classId: classId ?? null,
            identityOnly: identityOnly === true,
          },
        },
      }),
      snapshotVersion,
    },
  };
}
