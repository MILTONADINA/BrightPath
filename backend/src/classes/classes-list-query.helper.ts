import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { PrismaService } from '../prisma/prisma.service';
import { CLASS_WITH_TEACHER_INCLUDE } from './class-teacher-select';
import { classesListWhere } from './classes-list-scope.helper';

interface ClassesListQuery {
  academicYearId?: string;
  teacherId?: string;
  page?: number;
  limit?: number;
  grantedSchools?: string[];
}

/** Paginated parent classes with a real active-enrollment count across sections. */
export async function listClassesForActor(
  prisma: PrismaService,
  userId: string,
  query: ClassesListQuery = {},
) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 25;
  const where = await classesListWhere(prisma, userId, query.grantedSchools);
  if (query.academicYearId) where.academic_year_id = query.academicYearId;
  if (query.teacherId) where.class_teacher_id = query.teacherId;
  const [rows, total] = await Promise.all([
    prisma.classes.findMany({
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
    prisma.classes.count({ where }),
  ]);
  const data = rows.map(({ class_sections = [], ...row }) => ({
    ...row,
    _count: {
      student_enrollments: class_sections.reduce(
        (sum, section) => sum + section._count.student_enrollments,
        0,
      ),
    },
  }));
  return { data, meta: { total, page, limit, hasMore: page * limit < total } };
}
