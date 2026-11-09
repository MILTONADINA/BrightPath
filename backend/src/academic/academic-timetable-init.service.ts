import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableInitQueryDto } from './dto/academic-timetable-init.dto';
import {
  assertOrganizationInTenant,
  resolveActorCapabilityOrganizationId,
} from '../common/organization-tenant-guard';
import { TIMETABLE_GENERATOR_ROLES } from './academic-timetable-policy.roles';
import {
  anyCapTruncated,
  capTimetableInput,
  TIMETABLE_INPUT_CAP,
} from './academic-timetable-init-cap.helper';

export interface TimetableInitClassSection {
  id: string;
  name: string;
  program_id: string;
  enrollments: { count: number }[];
}

export interface TimetableInitCourse {
  id: string;
  name: string;
  code?: string;
  program_id: string;
}

export interface TimetableInitTeacher {
  profile_id: string;
}

export interface TimetableInitData {
  classSections: TimetableInitClassSection[];
  courses: TimetableInitCourse[];
  teachers: TimetableInitTeacher[];
  rooms: string[];
  truncated: boolean;
}

/**
 * Bootstrap payload for the portal timetable auto-generator
 * (apps/portal/src/lib/timetable-generator/generator.ts): class sections with
 * their live enrollment counts, courses tagged with their owning program,
 * assignable teachers, and the distinct room list. All tenant-scoped.
 */
@Injectable()
export class AcademicTimetableInitService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async initData(
    userId: string,
    query: TimetableInitQueryDto,
  ): Promise<TimetableInitData> {
    const empty: TimetableInitData = {
      classSections: [],
      courses: [],
      teachers: [],
      rooms: [],
      truncated: false,
    };
    const tenantId = await this.tenant(userId);
    if (!tenantId) return empty;
    const organizationId = query.schoolId
      ? await this.requestedOrganization(tenantId, userId, query.schoolId)
      : await resolveActorCapabilityOrganizationId(
          this.prisma,
          tenantId,
          userId,
          TIMETABLE_GENERATOR_ROLES,
        );

    const yearScope = query.academicYearId
      ? { academic_year_id: query.academicYearId }
      : {};
    const sectionOrganizationScope = {
      OR: [
        { classes: { organization_id: organizationId } },
        { programs: { organization_id: organizationId } },
      ],
    };

    const [sections, enrollCounts, programCourses, staffRows, roomRows] =
      await Promise.all([
        this.prisma.class_sections.findMany({
          // is_active:true — exclude sections of soft-deleted classes (the
          // class-soft-delete cascade flips is_active=false; no deleted_at col).
          where: {
            tenant_id: tenantId,
            is_active: true,
            ...yearScope,
            ...sectionOrganizationScope,
          },
          select: { id: true, name: true, program_id: true },
          take: TIMETABLE_INPUT_CAP + 1,
        }),
        this.prisma.student_enrollments.groupBy({
          by: ['class_section_id'],
          where: {
            tenant_id: tenantId,
            deleted_at: null,
            ...yearScope,
            class_sections: sectionOrganizationScope,
          },
          _count: { _all: true },
        }),
        this.prisma.program_courses.findMany({
          where: {
            tenant_id: tenantId,
            courses: { tenant_id: tenantId, is_active: true },
            programs: { organization_id: organizationId },
          },
          select: {
            program_id: true,
            courses: {
              select: { id: true, course_name: true, course_code: true },
            },
          },
          take: TIMETABLE_INPUT_CAP + 1,
        }),
        this.prisma.staff.findMany({
          where: {
            tenant_id: tenantId,
            deleted_at: null,
            profile_id: { not: null },
            organization_id: organizationId,
          },
          select: { profile_id: true },
          take: TIMETABLE_INPUT_CAP + 1,
        }),
        this.prisma.class_sections.groupBy({
          // INV-TRUTH-004: Prisma Client distinct is post-query; group in SQL
          // so duplicate section rooms cannot consume the final room cap.
          by: ['room_number'],
          where: {
            tenant_id: tenantId,
            room_number: { not: null },
            ...sectionOrganizationScope,
          },
          orderBy: { room_number: 'asc' },
          take: TIMETABLE_INPUT_CAP + 1,
        }),
      ]);

    const sectionInput = capTimetableInput(sections);
    const courseInput = capTimetableInput(programCourses);
    const teacherInput = capTimetableInput(staffRows);
    const roomInput = capTimetableInput(roomRows);
    const capped = [sectionInput, courseInput, teacherInput, roomInput];

    const countBySection = new Map(
      enrollCounts.map((e) => [e.class_section_id, e._count._all]),
    );

    return {
      classSections: sectionInput.rows.map((s) => ({
        id: s.id,
        name: s.name,
        program_id: s.program_id ?? '',
        enrollments: [{ count: countBySection.get(s.id) ?? 0 }],
      })),
      courses: courseInput.rows.map((pc) => ({
        id: pc.courses.id,
        name: pc.courses.course_name,
        code: pc.courses.course_code,
        program_id: pc.program_id,
      })),
      teachers: teacherInput.rows
        .filter((s): s is { profile_id: string } => s.profile_id != null)
        .map((s) => ({ profile_id: s.profile_id })),
      rooms: roomInput.rows
        .map((r) => r.room_number)
        .filter((r): r is string => r != null),
      truncated: anyCapTruncated(...capped),
    };
  }

  private async requestedOrganization(
    tenantId: string,
    userId: string,
    organizationId: string,
  ): Promise<string> {
    await assertOrganizationInTenant(
      this.prisma,
      tenantId,
      organizationId,
      userId,
      TIMETABLE_GENERATOR_ROLES,
    );
    return organizationId;
  }
}
