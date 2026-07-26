import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GradesCreateEnrollmentDto } from './dto/create-enrollment.dto';
import { GradesUpdateEnrollmentDto } from './dto/update-enrollment.dto';
import { letterToPoints } from './grades-academic.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { insertEnrollmentIdempotent } from '../academic/student-course-enrollment-race.util';

type EnrollmentWithCourse = {
  id: string;
  student_id: string;
  course_id: string;
  status: string | null;
  grade: string | null;
  enrollment_date: Date | null;
  courses: {
    course_code: string;
    course_name: string;
    credit_hours: number;
  } | null;
};

/** Shape consumed by apps/portal grades/academic.ts `StudentEnrollment`. */
export interface StudentEnrollmentRow {
  id: string;
  student_id: string;
  course_id: string;
  course_name?: string;
  course_code?: string;
  credit_hours: number;
  grade?: string;
  grade_points?: number;
  status: string;
  enrolled_at: string;
}

const COURSE_SELECT = {
  course_code: true,
  course_name: true,
  credit_hours: true,
} as const;

const ENROLLMENT_SELECT = {
  id: true,
  student_id: true,
  course_id: true,
  status: true,
  grade: true,
  enrollment_date: true,
  courses: { select: COURSE_SELECT },
} as const;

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

  private map(e: EnrollmentWithCourse): StudentEnrollmentRow {
    const points = letterToPoints(e.grade);
    return {
      id: e.id,
      student_id: e.student_id,
      course_id: e.course_id,
      course_name: e.courses?.course_name,
      course_code: e.courses?.course_code,
      credit_hours: e.courses?.credit_hours ?? 0,
      grade: e.grade ?? undefined,
      grade_points: points ?? undefined,
      status: e.status ?? 'enrolled',
      enrolled_at: (e.enrollment_date ?? new Date()).toISOString(),
    };
  }

  /** List a student's course enrollments, optionally filtered by semester. */
  async listEnrollments(
    userId: string,
    studentId: string,
    termId?: string,
  ): Promise<StudentEnrollmentRow[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.student_course_enrollments.findMany({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        ...(termId ? { semester_id: termId } : {}),
      },
      select: ENROLLMENT_SELECT,
      orderBy: { enrollment_date: 'desc' },
      take: 1000,
    });
    return rows.map((r) => this.map(r));
  }

  /** Enrol a student in a course (staff only). */
  async createEnrollment(
    userId: string,
    studentId: string,
    dto: GradesCreateEnrollmentDto,
  ): Promise<StudentEnrollmentRow> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new ForbiddenException('No tenant context');
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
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
        return this.map(existing);
      const reactivated = await this.prisma.student_course_enrollments.update({
        where: { id: existing.id },
        data: { status: 'enrolled', updated_at: new Date() },
        select: ENROLLMENT_SELECT,
      });
      return this.map(reactivated);
    }
    // Non-atomic findFirst→create races duplicate the enrolment (double-counted
    // GPA credit hours); resolve against the active-unique index — P2002 returns
    // the concurrent winner's row idempotently.
    const created = await insertEnrollmentIdempotent(
      this.prisma,
      { data: { ...naturalKey, status: 'enrolled' }, select: ENROLLMENT_SELECT },
      naturalKey,
    );
    return this.map(created);
  }

  /** Update an enrollment's letter grade (staff only, tenant-scoped). */
  async updateEnrollment(
    userId: string,
    enrollmentId: string,
    dto: GradesUpdateEnrollmentDto,
  ): Promise<StudentEnrollmentRow> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new ForbiddenException('No tenant context');
    const existing = await this.prisma.student_course_enrollments.findFirst({
      where: { id: enrollmentId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Enrollment not found');
    const updated = await this.prisma.student_course_enrollments.update({
      where: { id: enrollmentId },
      // gradePoints has no column; grade drives the derived response value.
      data: {
        ...(dto.grade !== undefined ? { grade: dto.grade } : {}),
        updated_at: new Date(),
      },
      select: ENROLLMENT_SELECT,
    });
    return this.map(updated);
  }
}
