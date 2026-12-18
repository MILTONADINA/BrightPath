import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GradesCreateEnrollmentDto } from './dto/create-enrollment.dto';
import { GradesUpdateEnrollmentDto } from './dto/update-enrollment.dto';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { insertEnrollmentIdempotent } from '../academic/student-course-enrollment-race.util';
import {
  ENROLLMENT_SELECT,
  mapEnrollmentRowFor,
  mapRowsFor,
} from './grades-enrollments-mapping.helper';
import type { StudentEnrollmentRow } from './grades-enrollments-mapping.helper';
import {
  assertStudentCourseEnrollmentScope,
  assertStudentCourseStudentScope,
} from '../academic/student-course-enrollment-scope.helper';
import { toCursorPage } from '../common/keyset-pagination.helper';
import {
  cappedListWindow,
  type CappedListPage,
  type CappedListResult,
} from './grades-capped-list.helper';

export type { StudentEnrollmentRow } from './grades-enrollments-mapping.helper';

/**
 * Course-enrollment reads/writes for the tertiary Course Credits surface,
 * backed by `student_course_enrollments`. Tenant is resolved from the caller;
 * mutations re-assert tenant ownership before writing. `grade_points` is derived
 * from the letter grade (the table has no grade_points column).
 */
@Injectable()
export class GradesEnrollmentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Course enrollments, newest first, one keyset page at a time (INV-TRUTH-022). */
  async listEnrollments(
    userId: string,
    studentId: string,
    termId?: string,
    roles?: string[],
    page?: CappedListPage,
  ): Promise<CappedListResult<StudentEnrollmentRow>> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new ForbiddenException('No tenant context');
    if (roles) {
      await assertStudentCourseStudentScope(
        this.prisma,
        tenantId,
        userId,
        studentId,
        roles,
      );
    }
    const where = {
      tenant_id: tenantId,
      student_id: studentId,
      ...(termId ? { semester_id: termId } : {}),
    };
    const { limit, take, cursorArgs } = cappedListWindow(page);
    const [rows, total] = await Promise.all([
      this.prisma.student_course_enrollments.findMany({
        where,
        select: ENROLLMENT_SELECT,
        orderBy: [{ enrollment_date: 'desc' }, { id: 'desc' }],
        ...cursorArgs,
        take,
      }),
      this.prisma.student_course_enrollments.count({ where }),
    ]);
    const { data, meta } = toCursorPage(rows, limit, total);
    return { data: await mapRowsFor(this.prisma, tenantId, data), meta };
  }

  /** Enrol a student in a course (staff only). */
  async createEnrollment(
    userId: string,
    studentId: string,
    dto: GradesCreateEnrollmentDto,
    roles?: string[],
  ): Promise<StudentEnrollmentRow> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new ForbiddenException('No tenant context');
    if (roles) {
      await assertStudentCourseStudentScope(
        this.prisma,
        tenantId,
        userId,
        studentId,
        roles,
      );
    } else {
      const student = await this.prisma.students.findFirst({
        where: { id: studentId, tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });
      if (!student) throw new NotFoundException('Student not found');
    }
    const course = await this.prisma.courses.findFirst({
      where: { id: dto.courseId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!course) throw new NotFoundException('Course not found');
    // Only bind a semester when it is a real tenant semester; else leave null.
    const semesterId =
      dto.termId &&
      (await this.prisma.semesters.findFirst({
        where: { id: dto.termId, tenant_id: tenantId },
        select: { id: true },
      }))
        ? dto.termId
        : null;
    // Idempotent enrol: a double-submit / offline replay must not insert a
    // duplicate (student, course, term) row — a second graded copy would
    // double-count credit hours in GPA. Mirror the sibling enrol paths
    // (SubjectsEnrollmentsService.enroll, UniversityWriteService.createEnrollment):
    // reactivate a withdrawn/dropped row, otherwise return the existing one.
    const naturalKey = {
      tenant_id: tenantId,
      student_id: studentId,
      course_id: dto.courseId,
      semester_id: semesterId,
    };
    const existing = await this.prisma.student_course_enrollments.findFirst({
      where: naturalKey,
      select: ENROLLMENT_SELECT,
    });
    if (existing) {
      if (ENROLLED_STATUSES.includes(existing.status ?? ''))
        return mapEnrollmentRowFor(this.prisma, tenantId, existing);
      const reactivated = await this.prisma.student_course_enrollments.update({
        where: { id: existing.id, tenant_id: tenantId },
        data: { status: 'enrolled', updated_at: new Date() },
        select: ENROLLMENT_SELECT,
      });
      return mapEnrollmentRowFor(this.prisma, tenantId, reactivated);
    }
    // Non-atomic findFirst→create races duplicate the enrolment (double-counted
    // GPA credit hours); resolve against the active-unique index — P2002 returns
    // the concurrent winner's row idempotently.
    const created = await insertEnrollmentIdempotent(
      this.prisma,
      {
        data: { ...naturalKey, status: 'enrolled' },
        select: ENROLLMENT_SELECT,
      },
      naturalKey,
    );
    return mapEnrollmentRowFor(this.prisma, tenantId, created);
  }

  /** Update an enrollment's letter grade (staff only, tenant-scoped). */
  async updateEnrollment(
    userId: string,
    enrollmentId: string,
    dto: GradesUpdateEnrollmentDto,
    roles?: string[],
  ): Promise<StudentEnrollmentRow> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new ForbiddenException('No tenant context');
    if (roles) {
      await assertStudentCourseEnrollmentScope(
        this.prisma,
        tenantId,
        userId,
        enrollmentId,
        roles,
      );
    }
    const existing = await this.prisma.student_course_enrollments.findFirst({
      where: { id: enrollmentId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Enrollment not found');
    // The write carries the tenant too (INV-TENANCY-001): a row that left the
    // caller's tenant after the read matches nothing and surfaces as P2025 → 404.
    const updated = await this.prisma.student_course_enrollments.update({
      where: { id: enrollmentId, tenant_id: tenantId },
      // gradePoints has no column; grade drives the derived response value.
      data: {
        ...(dto.grade !== undefined ? { grade: dto.grade } : {}),
        updated_at: new Date(),
      },
      select: ENROLLMENT_SELECT,
    });
    return mapEnrollmentRowFor(this.prisma, tenantId, updated);
  }
}
