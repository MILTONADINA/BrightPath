import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  deanDepartments,
  deanSections,
  deanStats,
} from './university-dean-dashboard.helper';
import { dvcPendingPage } from './university-dvc-pending.helper';
import type { DVCPendingQueryDto } from './dto/dvc-pending-query.dto';
import { universityAnnouncements } from './university-announcements.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  universityDvcStats,
  universityResearchProjects,
  universityThesisSubmissions,
} from './university-dvc-dashboard.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';

@Injectable()
export class UniversityDashboardService {
  constructor(private prisma: PrismaService) {}
  async getVCStats(tenantId: string, schools: readonly string[] | null) {
    // INV-TENANCY-013: `schools` null is an institution-wide caller; otherwise
    // every figure counts those schools only, and an empty list counts nothing.
    const own = schools && { organization_id: { in: [...schools] } };
    const [students, staff, faculties, departments, programs, courses] =
      await Promise.all([
        this.prisma.students.count({
          where: {
            tenant_id: tenantId,
            ...own,
            deleted_at: null,
            current_status: 'active',
          },
        }),
        this.prisma.staff.count({
          where: {
            tenant_id: tenantId,
            ...own,
            deleted_at: null,
            employment_status: 'active',
          },
        }),
        this.prisma.faculties.count({
          where: { tenant_id: tenantId, ...own },
        }),
        this.prisma.academic_departments.count({
          where: { tenant_id: tenantId, ...(own && { faculties: own }) },
        }),
        this.prisma.academic_programs.count({
          where: {
            tenant_id: tenantId,
            ...(own && { academic_departments: { faculties: own } }),
          },
        }),
        this.publishedCourseCount(tenantId, schools),
      ]);
    return { students, staff, faculties, departments, programs, courses };
  }

  /**
   * FR-024 (features/feature-88-tertiary-registration.md), owner record O81:
   * forward-only. Counts the `course` items of each school's current catalogue
   * publication (highest publication_version, the currency rule of
   * university-offering-publication.helper.ts). Drafts, superseded publications
   * and old university_courses rows are not read. One aggregate statement: no
   * row cap, and a failed read rejects instead of becoming zero.
   * `schools` null is an institution-wide caller; otherwise only those schools
   * count, and an empty list counts nothing.
   */
  private async publishedCourseCount(
    tenantId: string,
    schools: readonly string[] | null,
  ): Promise<number> {
    const [figure] = await this.prisma.$queryRaw<Array<{ courses: number }>>`
      SELECT COUNT(*)::int AS courses
        FROM (
          SELECT DISTINCT ON (organization_id) manifest
            FROM public.tertiary_catalogue_publications
           WHERE tenant_id = ${tenantId}::uuid
             AND (${schools === null}::boolean
                  OR organization_id = ANY(${schools ?? []}::uuid[]))
           ORDER BY organization_id, publication_version DESC
        ) AS current_catalogue
       CROSS JOIN LATERAL jsonb_array_elements(current_catalogue.manifest) AS item
       WHERE item ->> 'kind' = 'course'
    `;
    return figure.courses;
  }

  async getVCAnnouncements(tenantId: string) {
    return universityAnnouncements(this.prisma, tenantId);
  }

  async getDeanStats(
    tenantId: string,
    userId: string,
    roles: readonly string[] | readonly ActorRoleRow[],
  ) {
    return deanStats(this.prisma, tenantId, userId, roles);
  }

  async getDeanDepartments(
    tenantId: string,
    userId: string,
    roles: readonly string[] | readonly ActorRoleRow[],
  ) {
    return deanDepartments(this.prisma, tenantId, userId, roles);
  }

  async getDeanCourseSections(
    tenantId: string,
    userId: string,
    roles: readonly string[] | readonly ActorRoleRow[],
  ) {
    return deanSections(this.prisma, tenantId, userId, roles);
  }

  async getLecturerStats(tenantId: string, userId: string) {
    const [myCourses, totalStudents, pendingGrades, upcomingClasses] =
      await Promise.all([
        this.prisma.course_sections.count({
          where: { tenant_id: tenantId, instructor_id: userId },
        }),
        this.prisma.course_enrollments.count({
          where: {
            course_sections: { instructor_id: userId, tenant_id: tenantId },
          },
        }),
        this.prisma.course_enrollments.count({
          where: {
            course_sections: { instructor_id: userId, tenant_id: tenantId },
            final_grade: null,
          },
        }),
        this.prisma.timetable_entries.count({
          where: {
            class_sections: { class_teacher_id: userId, tenant_id: tenantId },
          },
        }),
      ]);
    return { myCourses, totalStudents, pendingGrades, upcomingClasses };
  }

  async getLecturerCourses(tenantId: string, userId: string) {
    return this.prisma.course_sections.findMany({
      where: { tenant_id: tenantId, instructor_id: userId },
      include: {
        university_courses: {
          select: { name: true, code: true, credits: true },
        },
        course_enrollments: {
          take: 5,
          include: {
            students: {
              select: {
                first_name: true,
                last_name: true,
                admission_number: true,
              },
            },
          },
        },
      },
      take: 100,
    });
  }

  async getDVCStats(context: UniversityAuthorizationContext) {
    return universityDvcStats(this.prisma, context);
  }

  getDVCPending(
    context: UniversityAuthorizationContext,
    kind: 'research' | 'thesis',
    query: DVCPendingQueryDto,
  ) {
    const { tenantId, organizationScope } = context;
    return dvcPendingPage(this.prisma, tenantId, kind, query, organizationScope); // prettier-ignore
  }

  async getResearchProjects(context: UniversityAuthorizationContext) {
    return universityResearchProjects(this.prisma, context);
  }

  async getThesisSubmissions(context: UniversityAuthorizationContext) {
    return universityThesisSubmissions(this.prisma, context);
  }
}
