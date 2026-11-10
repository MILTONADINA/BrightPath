import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { PrismaService } from '../prisma/prisma.service';
import {
  cohortListMeta,
  readListSnapshot,
} from '../common/list-snapshot.helper';
import { CLASS_WITH_TEACHER_INCLUDE } from './class-teacher-select';
import { classesListWhere } from './classes-list-scope.helper';

interface ClassesListQuery {
  academicYearId?: string;
  teacherId?: string;
  page?: number;
  limit?: number;
}

/** Paginated parent classes with a real active-enrollment count across sections. */
export async function listClassesForActor(
  prisma: PrismaService,
  userId: string,
  query: ClassesListQuery = {},
) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 25;
  const where = await classesListWhere(prisma, userId);
  if (query.academicYearId) where.academic_year_id = query.academicYearId;
  if (query.teacherId) where.class_teacher_id = query.teacherId;
  // US-52.1 / FR-001 / FR-002: rows and cohort count share one snapshot, and
  // the scope predicate is the same `where` for both.
  const { value, as_of } = await readListSnapshot(prisma, async (tx) => {
    const [rows, count] = await Promise.all([
      tx.classes.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        include: {
          ...CLASS_WITH_TEACHER_INCLUDE,
          class_sections: {
            select: {
              _count: {
                select: {
                  student_enrollments: {
                    where: {
                      deleted_at: null,
                      status: { in: ENROLLED_STATUSES },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      tx.classes.count({ where }),
    ]);
    return { rows, count };
  });
  const data = value.rows.map(({ class_sections = [], ...row }) => ({
    ...row,
    _count: {
      student_enrollments: class_sections.reduce(
        (sum, section) => sum + section._count.student_enrollments,
        0,
      ),
    },
  }));
  return {
    data,
    meta: cohortListMeta({
      page,
      limit,
      cohortTotal: value.count,
      pageCount: data.length,
      asOf: as_of,
      scope: {
        where,
        academic_year_id: query.academicYearId ?? null,
        class_teacher_id: query.teacherId ?? null,
      },
    }),
  };
}
