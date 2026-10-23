import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EnrollStudentCourseDto } from './dto/enroll-student-course.dto';
import { insertEnrollmentIdempotent } from './student-course-enrollment-race.util';
import { assertStudentCourseStudentScope } from './student-course-enrollment-scope.helper';
import { STUDENT_COURSE_ENROLLMENT_WRITE_ROLES } from './student-course-enrollment-policy.roles';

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
   * - R78: cross-tenant FK guard on the client-supplied courseId — without it a
   *   tenant-A caller could enroll against a tenant-B course (stamped tenant=A),
   *   later leaking that course back via the include:{courses:true} read. The
   *   courses model has no deleted_at column, so no soft-delete filter.
   * - R73-10: idempotent on the natural key (student_id + course_id +
   *   tenant_id) — a retry or double-click must not insert a duplicate row.
   *   The soft-withdraw path flips status to 'withdrawn' instead of deleting, so
   *   an existing row may be inactive; re-enrolling must reactivate it, not
   *   silently return the withdrawn row.
   */
  async enroll(tenantId: string, userId: string, data: EnrollStudentCourseDto) {
    const student = await assertStudentCourseStudentScope(
      this.prisma,
      tenantId,
      userId,
      data.studentId,
      STUDENT_COURSE_ENROLLMENT_WRITE_ROLES,
    );

    const course = await this.prisma.courses.findFirst({
      where: { id: data.courseId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!course) throw new NotFoundException('Course not found');

    const existing = await this.prisma.student_course_enrollments.findFirst({
      where: {
        student_id: data.studentId,
        course_id: data.courseId,
        tenant_id: tenantId,
      },
    });
    if (existing) {
      if (existing.status !== 'enrolled') {
        return this.prisma.student_course_enrollments.update({
          where: {
            id: existing.id,
            tenant_id: tenantId,
            students: { organization_id: student.organization_id },
          },
          data: { status: 'enrolled', updated_at: new Date() },
        });
      }
      return existing;
    }

    // Non-atomic findFirst→create races duplicate the row; resolve against the
    // active-unique index (P2002 → return the concurrent winner idempotently).
    return insertEnrollmentIdempotent(
      this.prisma,
      {
        data: {
          student_id: data.studentId,
          course_id: data.courseId,
          tenant_id: tenantId,
        },
      },
      {
        student_id: data.studentId,
        course_id: data.courseId,
        tenant_id: tenantId,
      },
    );
  }
}
