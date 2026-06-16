import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EnrollStudentCourseDto } from './dto/enroll-student-course.dto';

/**
 * Subjects Enrollments Service
 * Holds the enroll-student write path (FK guard + idempotent create) so the
 * controller stays within its line budget.
 */
@Injectable()
export class SubjectsEnrollmentsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Enroll a student in a course, scoped to the caller's tenant.
   *
   * - R73-14: cross-tenant FK guard on the client-supplied studentId (Prisma
   *   bypasses RLS). `deleted_at: null` keeps a soft-deleted student out — a
   *   withdrawn/archived child must not be enrollable into a course.
   * - R73-10: idempotent on the natural key (student_id + course_id +
   *   tenant_id) — a retry or double-click must not insert a duplicate row.
   *   The withdraw path hard-deletes, so any existing row is active; return it.
   */
  async enroll(tenantId: string, data: EnrollStudentCourseDto) {
    const student = await this.prisma.students.findFirst({
      where: { id: data.studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    const existing = await this.prisma.student_course_enrollments.findFirst({
      where: {
        student_id: data.studentId,
        course_id: data.courseId,
        tenant_id: tenantId,
      },
    });
    if (existing) return existing;

    return this.prisma.student_course_enrollments.create({
      data: {
        student_id: data.studentId,
        course_id: data.courseId,
        tenant_id: tenantId,
      },
    });
  }
}
