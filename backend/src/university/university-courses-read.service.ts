import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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

  private async resolveTenant(userId: string): Promise<string | null> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  async listCourseOfferings(
    userId: string,
    filters: { academicYearId?: string; semester?: number },
  ) {
    const tenantId = await this.resolveTenant(userId);
    if (!tenantId) return [];

    return this.prisma.course_offerings.findMany({
      where: {
        tenant_id: tenantId,
        ...(filters.academicYearId
          ? { academic_year_id: filters.academicYearId }
          : {}),
        ...(filters.semester ? { semester: filters.semester } : {}),
      },
      include: {
        courses: {
          select: { id: true, course_code: true, course_name: true },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async listCourseRegistrations(
    userId: string,
    filters: { studentId?: string; enrollmentId?: string },
  ) {
    const tenantId = await this.resolveTenant(userId);
    if (!tenantId) return [];

    return this.prisma.course_enrollments.findMany({
      where: {
        tenant_id: tenantId,
        ...(filters.studentId ? { student_id: filters.studentId } : {}),
        // `enrollmentId` in the portal targets a program enrollment; this
        // schema scopes registrations by the course section, so we filter by
        // section when the caller supplies one via enrollmentId.
        ...(filters.enrollmentId ? { section_id: filters.enrollmentId } : {}),
      },
      include: {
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
