import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { STAFF_IDENTITY_SELECT } from './staff-identity-select';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';
import {
  assertScopeCoversResolvedOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { TIMETABLE_STUDENT_READ_ROLES } from './timetable-policy.roles';

/**
 * Per-student timetable: a student's timetable IS their current class
 * section's schedule from the active timetable. Resolves
 * student -> current enrollment (class_section) -> active timetable ->
 * entries, all tenant-scoped. Honest empty array whenever any link is
 * missing (no tenant, no enrollment, no active timetable).
 */
@Injectable()
export class TimetableStudentService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** The student's current class-section id (latest non-completed enrollment). */
  private async currentClassSectionId(
    tenantId: string,
    studentId: string,
    organizationId: string,
  ): Promise<string | null> {
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        deleted_at: null,
        status: { in: ['enrolled', 'active'] },
        class_sections: {
          OR: [
            { classes: { organization_id: organizationId } },
            { programs: { organization_id: organizationId } },
          ],
        },
      },
      select: { class_section_id: true },
      orderBy: { enrollment_date: 'desc' },
    });
    return enrollment?.class_section_id ?? null;
  }

  /** The active timetable's id for the tenant, if any. */
  private async activeTimetableId(
    tenantId: string,
    organizationId: string,
  ): Promise<string | null> {
    const active = await this.prisma.timetables.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        is_active: true,
      },
      select: { id: true },
    });
    return active?.id ?? null;
  }

  /**
   * The student's weekly schedule (entries of their class section from the
   * active timetable). Same shape as the class-schedule view the portal
   * already consumes.
   */
  async getStudentSchedule(
    userId: string,
    studentId: string,
    /** The learner's school, when a guardian relationship admitted the read. */
    admittedSchool?: string,
  ) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];

    const [student, scope] = await Promise.all([
      this.prisma.students.findFirst({
        where: { id: studentId, tenant_id: tenantId, deleted_at: null },
        select: { organization_id: true },
      }),
      admittedSchool
        ? Promise.resolve({
            tenantWide: false,
            organizationIds: [admittedSchool],
          })
        : resolveActorCapabilityOrganizationScope(
            this.prisma,
            tenantId,
            userId,
            TIMETABLE_STUDENT_READ_ROLES,
          ),
    ]);
    // INV-TENANCY-013: a missing or foreign-tenant learner gets the same 404
    // as a sibling-school one, so the answer never reveals that an id exists.
    const organizationId = student?.organization_id;
    assertScopeCoversResolvedOrganization(
      scope,
      organizationId,
      'Student not found',
    );

    const classSectionId = await this.currentClassSectionId(
      tenantId,
      studentId,
      organizationId,
    );
    if (!classSectionId) return [];

    const activeTimetableId = await this.activeTimetableId(
      tenantId,
      organizationId,
    );
    if (!activeTimetableId) return [];

    return this.prisma.timetable_entries.findMany({
      where: {
        tenant_id: tenantId,
        timetable_id: activeTimetableId,
        class_section_id: classSectionId,
      },
      take: 200,
      include: {
        subjects: { select: SUBJECT_APPLIED_SELECT },
        staff: { select: STAFF_IDENTITY_SELECT },
      },
      orderBy: [{ day_of_week: 'asc' }, { period_number: 'asc' }],
    });
  }
}
