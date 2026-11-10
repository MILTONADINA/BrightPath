import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import {
  cohortListMeta,
  readListSnapshot,
  scopeDigest,
} from '../common/list-snapshot.helper';
import { PrismaService } from '../prisma/prisma.service';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';

export interface StudentGradesPageQuery {
  page?: number;
  limit?: number;
  after?: string;
}

const STUDENT_GRADE_INCLUDE = {
  subjects: { select: SUBJECT_APPLIED_SELECT },
  // deleted_at is internal: the page's where clause already excludes
  // tombstoned assessments, so the column is never part of the wire shape.
  assessments: { omit: { deleted_at: true }, include: { terms: true } },
} satisfies Prisma.gradesInclude;

export async function listStudentGradesPage(
  prisma: PrismaService,
  where: Prisma.gradesWhereInput,
  query: StudentGradesPageQuery,
) {
  const limit = Math.min(Math.max(1, query.limit ?? 100), 100);
  const orderBy: Prisma.gradesOrderByWithRelationInput[] = [
    { created_at: 'desc' },
    { id: 'desc' },
  ];

  // US-52.1 / FR-001 / FR-002: rows and cohort count share one snapshot under
  // the same tenant and learner-visibility predicate.
  if (query.page !== undefined) {
    const page = query.page;
    const { value, as_of } = await readListSnapshot(prisma, async (tx) => {
      const [data, count] = await Promise.all([
        tx.grades.findMany({
          where,
          include: STUDENT_GRADE_INCLUDE,
          orderBy,
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.grades.count({ where }),
      ]);
      return { data, count };
    });
    return {
      data: value.data,
      meta: cohortListMeta({
        page,
        limit,
        cohortTotal: value.count,
        pageCount: value.data.length,
        asOf: as_of,
        scope: { where },
      }),
    };
  }

  const cursor = decodeCreatedAtCursor(query.after);
  const { value, as_of } = await readListSnapshot(prisma, async (tx) => {
    const [rows, count] = await Promise.all([
      tx.grades.findMany({
        where,
        include: STUDENT_GRADE_INCLUDE,
        orderBy,
        ...createdAtCursorArgs(cursor),
        take: limit + 1,
      }),
      tx.grades.count({ where }),
    ]);
    return { rows, count };
  });
  const cursorPage = toCursorPage(value.rows, limit, value.count);
  return {
    ...cursorPage,
    meta: {
      ...cursorPage.meta,
      cohort_total: value.count,
      page_count: cursorPage.data.length,
      completeness: 'SNAPSHOT' as const,
      as_of,
      scope_digest: scopeDigest({ where }),
    },
  };
}
