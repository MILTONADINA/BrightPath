import { PrismaService } from '../prisma/prisma.service';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { findAcademicIdPage } from './academic-id-page.helper';

/** Keyset page of a student's course enrollments, tenant-predicated. */
export function findStudentCourseEnrollmentPage(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  query?: PaginationQueryDto,
) {
  return findAcademicIdPage({
    where: { student_id: studentId, tenant_id: tenantId },
    query,
    find: (args) =>
      prisma.student_course_enrollments.findMany({
        ...args,
        include: { courses: true },
      }),
    count: (where) => prisma.student_course_enrollments.count({ where }),
  });
}
