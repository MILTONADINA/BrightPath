import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateChairSectionDto,
  UpdateChairSectionDto,
} from './dto/university-chair-sections.dto';
import { assertInstructorInOrganization } from './university-fk-guards';
import {
  courseDepartmentScopeWhere,
  resolveUniversityLeaderScope,
  sectionDepartmentScopeWhere,
} from './university-leader-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

/**
 * UniversityChairSectionsService — create/update course_sections for the
 * department-chair dashboard. The chair section belongs to a
 * `university_courses` row; both the course and the section are tenant-scoped
 * to the caller's JWT subject, never to anything in the request body.
 */
@Injectable()
export class UniversityChairSectionsService {
  constructor(private readonly prisma: PrismaService) {}

  async createSection(
    context: UniversityAuthorizationContext,
    dto: CreateChairSectionDto,
  ) {
    const { tenantId, userId, roleRows } = context;
    const scope = await resolveUniversityLeaderScope(
      this.prisma,
      tenantId,
      userId,
      roleRows,
    );

    // The section's course must exist within the caller's tenant.
    const course = await this.prisma.university_courses.findFirst({
      where: {
        id: dto.courseId,
        tenant_id: tenantId,
        retired_at: null,
        ...courseDepartmentScopeWhere(scope),
      },
      select: { id: true },
    });
    if (!course) {
      throw new NotFoundException('Course not found for this tenant');
    }

    // academic_year_id is a REQUIRED NOT-NULL FK to academic_years that Prisma
    // writes with the DB role bypassing RLS, so an unvalidated client value
    // would let a tenant-A caller reference a tenant-B academic year.
    const academicYear = await this.prisma.academic_years.findFirst({
      where: { id: dto.academicYearId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    return this.prisma.course_sections.create({
      data: {
        tenant_id: tenantId,
        course_id: dto.courseId,
        academic_year_id: dto.academicYearId,
        semester: dto.semester,
        section_number: dto.sectionNumber,
        max_enrollment: dto.maxEnrollment ?? 50,
        status: dto.status ?? 'open',
      },
    });
  }

  async updateSection(
    context: UniversityAuthorizationContext,
    sectionId: string,
    dto: UpdateChairSectionDto,
  ) {
    const { tenantId, userId, roleRows } = context;
    const scope = await resolveUniversityLeaderScope(
      this.prisma,
      tenantId,
      userId,
      roleRows,
    );

    // Tenant-scope the section before mutating it (guards against IDOR).
    const existing = await this.prisma.course_sections.findFirst({
      where: {
        id: sectionId,
        tenant_id: tenantId,
        ...sectionDepartmentScopeWhere(scope),
      },
      select: {
        id: true,
        university_courses: {
          select: {
            academic_departments: {
              select: { faculties: { select: { organization_id: true } } },
            },
          },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('Section not found for this tenant');
    }

    // The client-supplied instructor (an FK to the global users table that
    // Prisma reads bypassing RLS) must belong to the caller's tenant, else a
    // foreign user's email leaks via the dean dashboard's eager users join.
    if (dto.instructor_id) {
      await assertInstructorInOrganization(
        this.prisma,
        tenantId,
        existing.university_courses.academic_departments.faculties
          .organization_id,
        dto.instructor_id,
      );
    }

    return this.prisma.course_sections.update({
      where: { id: sectionId, tenant_id: tenantId },
      data: {
        ...(dto.instructor_id !== undefined
          ? { instructor_id: dto.instructor_id }
          : {}),
        ...(dto.maxEnrollment !== undefined
          ? { max_enrollment: dto.maxEnrollment }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }
}
