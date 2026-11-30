import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { AcademicListPage } from './dto/academic-list-page.dto';

/**
 * Keyset page of one student's course enrollments (academic-15). Ordered by
 * id because created_at is nullable and cannot anchor a stable cursor; `total`
 * is a count over the same tenant- and student-scoped where.
 */
export async function listStudentCourseEnrollmentsPage(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  page: AcademicListPage,
) {
  const limit = Math.min(page.limit ?? 100, 100);
  const cursor = decodeCreatedAtCursor(page.after);
  const where = { student_id: studentId, tenant_id: tenantId };
  const [rows, total] = await Promise.all([
    prisma.student_course_enrollments.findMany({
      where,
      include: { courses: true },
      orderBy: [{ id: 'asc' }],
      take: limit + 1,
      ...createdAtCursorArgs(cursor),
    }),
    prisma.student_course_enrollments.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
