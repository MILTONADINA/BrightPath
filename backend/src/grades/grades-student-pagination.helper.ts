import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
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

  if (query.page !== undefined) {
    const page = query.page;
    const [data, total] = await Promise.all([
      prisma.grades.findMany({
        where,
        include: STUDENT_GRADE_INCLUDE,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.grades.count({ where }),
    ]);
    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  const cursor = decodeCreatedAtCursor(query.after);
  const [rows, total] = await Promise.all([
    prisma.grades.findMany({
      where,
      include: STUDENT_GRADE_INCLUDE,
      orderBy,
      ...createdAtCursorArgs(cursor),
      take: limit + 1,
    }),
    prisma.grades.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
