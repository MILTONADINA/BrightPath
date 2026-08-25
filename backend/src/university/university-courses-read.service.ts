import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  listCourseOfferingsPage,
  type CourseOfferingPageQuery,
} from './university-course-offerings-page.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

const INSTITUTIONAL_COURSE_READERS = new Set([
  'admin',
  'vice_chancellor',
  'deputy_vice_chancellor',
  'registrar',
  'dean',
  'department_chair',
]);

/**
 * UniversityCoursesReadService — tenant-scoped reads for the tertiary portal's
 * course offerings and student course registrations.
 *
 * Offerings project `course_offerings` (with the parent `courses`). Student
 * registrations project `course_enrollments` (with `course_sections` + the
 * `university_courses` they belong to). Tenant is always resolved from the
 * caller's JWT subject via profiles — never trusted from the request.
 */
@Injectable()
export class UniversityCoursesReadService {
  constructor(private readonly prisma: PrismaService) {}

  async listCourseOfferings(
    context: UniversityAuthorizationContext,
    filters: CourseOfferingPageQuery,
  ) {
    return listCourseOfferingsPage(this.prisma, context.tenantId, filters);
  }

  async listCourseRegistrations(
    context: UniversityAuthorizationContext,
    filters: { studentId?: string; enrollmentId?: string },
  ) {
    const { tenantId, userId, roleRows, organizationScope } = context;
    const institutionalReader = roleRows.some((row) =>
      INSTITUTIONAL_COURSE_READERS.has(row.role),
    );
    const organizationWhere = organizationScope.tenantWide
      ? {}
      : { organization_id: { in: organizationScope.organizationIds } };

    return this.prisma.course_enrollments.findMany({
      where: {
        tenant_id: tenantId,
        ...(filters.studentId ? { student_id: filters.studentId } : {}),
        // `enrollmentId` in the portal targets a program enrollment; this
        // schema scopes registrations by the course section, so we filter by
        // section when the caller supplies one via enrollmentId.
        ...(filters.enrollmentId ? { section_id: filters.enrollmentId } : {}),
        students: { tenant_id: tenantId, ...organizationWhere },
        course_sections: {
          tenant_id: tenantId,
          ...(!institutionalReader ? { instructor_id: userId } : {}),
          university_courses: {
            tenant_id: tenantId,
            academic_departments: {
              tenant_id: tenantId,
              faculties: { tenant_id: tenantId, ...organizationWhere },
            },
          },
        },
      },
      select: {
        id: true,
        tenant_id: true,
        section_id: true,
        student_id: true,
        enrollment_date: true,
        status: true,
        grade: true,
        grade_points: true,
        attendance_percentage: true,
        midterm_grade: true,
        final_grade: true,
        remarks: true,
        created_at: true,
        updated_at: true,
        course_sections: {
          select: {
            id: true,
            section_number: true,
            semester: true,
            university_courses: {
              select: { id: true, code: true, name: true, credits: true },
            },
          },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }
}
