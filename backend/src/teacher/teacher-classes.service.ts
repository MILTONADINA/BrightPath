import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { TeacherCaller } from './teacher-caller';
import { assertCallerOwnsClass } from './teacher-class-ownership';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { PROFILE_APPLIED_SELECT } from '../common/applied-schema-selects';
import {
  loadEffectiveTeachingAssignments,
  loadTeacherAudienceSectionIds,
  teacherScopeForCapabilities,
} from './teacher-effective-assignment.helper';
import { findTeacherCurrentTerm } from './teacher-current-term.helper';

const TEACHING_CAPABILITIES = [
  'teacher',
  'class_teacher',
  'lecturer',
  'professor',
  'associate_professor',
  'senior_lecturer',
  'assistant_lecturer',
  'tutorial_assistant',
];

@Injectable()
export class TeacherClassesService {
  constructor(private prisma: PrismaService) {}

  async getStaffId(userId: string, tenantId: string): Promise<string> {
    const staffId = await this.getStaffIdOrNull(userId, tenantId);
    if (!staffId)
      throw new NotFoundException('Teacher record not found for user');
    return staffId;
  }
  // Resolve the caller's staff id, or null when they teach nothing — lets
  // graceful endpoints (e.g. GET /teacher/subjects) return [] instead of 404.
  async getStaffIdOrNull(
    userId: string,
    tenantId: string,
  ): Promise<string | null> {
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    return staff?.id ?? null;
  }

  async getStaffRecord(userId: string, tenantId: string) {
    return this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
      include: { profiles: { select: PROFILE_APPLIED_SELECT } },
    });
  }

  async getTeacherClasses(
    userId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    await this.getStaffId(userId, tenantId);
    const scope = await teacherScopeForCapabilities(
      this.prisma,
      tenantId,
      caller ?? { userId, roles: TEACHING_CAPABILITIES },
      TEACHING_CAPABILITIES,
    );
    return (
      await loadEffectiveTeachingAssignments(
        this.prisma,
        tenantId,
        userId,
        scope,
      )
    ).map((assignment) => ({
      class_section_id: assignment.classSectionId,
      subject_id: assignment.subjectId,
      class_sections: assignment.classSection,
      subjects: assignment.subject,
    }));
  }

  async getTimetable(userId: string, tenantId: string, date?: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    // R70-09: weekday in the TENANT timezone, not server-UTC (Vercel) — near midnight EAT would otherwise show the previous day's timetable.
    const tz = await resolveTenantTimezone(this.prisma, tenantId);
    const dayOfWeek = (date ? new Date(date) : new Date())
      .toLocaleDateString('en-US', { weekday: 'long', timeZone: tz })
      // day_of_week is stored lowercase (DTO enum) — match the casing.
      .toLowerCase();

    return this.prisma.timetable_entries.findMany({
      where: {
        teacher_id: staffId,
        tenant_id: tenantId,
        day_of_week: dayOfWeek,
      },
      include: {
        class_sections: { select: { name: true } },
        subjects: { select: { name: true } },
      },
      orderBy: { start_time: 'asc' },
      take: 100,
    });
  }

  async getMyClasses(userId: string, tenantId: string, caller?: TeacherCaller) {
    const entries = await this.getTeacherClasses(userId, tenantId, caller);
    return entries.map((e) => ({
      class_id: e.class_section_id,
      class_name: e.class_sections.name,
      subject_id: e.subject_id,
      subject_name: e.subjects.name,
      grade_level_name: e.class_sections.grade_levels?.name,
      student_count: e.class_sections._count.student_enrollments,
    }));
  }

  async getClassRoster(classId: string, tenantId: string, c?: TeacherCaller) {
    await assertCallerOwnsClass(this.prisma, classId, tenantId, c);
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        class_section_id: classId,
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
      },
      // SECURITY: clamp embedded students to identity fields (no PII).
      include: { students: { select: STUDENT_IDENTITY_SELECT } },
      take: 100,
    });
    return enrollments.map((e) => ({
      id: e.id,
      student_id: e.student_id,
      name: e.students?.profiles?.full_name ?? '',
      admission_number: e.students?.admission_number,
    }));
  }

  async getTeacherSubjects(
    userId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    if (!(await this.getStaffIdOrNull(userId, tenantId))) return [];
    const entries = await this.getTeacherClasses(userId, tenantId, caller);
    const subjects = new Map(entries.map((e) => [e.subject_id, e.subjects]));
    // Shape satisfies both portal consumers: Subject ({id,name,code,category})
    // and TeacherCourse ({id,name,subject_id}).
    return [...subjects.entries()].map(([subjectId, subject]) => ({
      id: subjectId,
      name: subject.name,
      code: subject.code,
      category: subject.category,
      subject_id: subjectId,
    }));
  }

  async getParentAudienceClassIds(
    userId: string,
    tenantId: string,
    caller: TeacherCaller,
  ): Promise<string[]> {
    const scope = await teacherScopeForCapabilities(
      this.prisma,
      tenantId,
      caller,
      TEACHING_CAPABILITIES,
    );
    return loadTeacherAudienceSectionIds(this.prisma, tenantId, userId, scope);
  }

  async getClassEnrollments(
    classId: string,
    tenantId: string,
    c?: TeacherCaller,
  ) {
    await assertCallerOwnsClass(this.prisma, classId, tenantId, c);
    return this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        class_section_id: classId,
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
      },
      // SECURITY: returns raw enrollment rows on the wire — clamp embedded
      // students to identity fields so the FULL students row (date_of_birth/
      // national_id/guardian_*/address) does not leak to TEACHER/ADMIN.
      include: { students: { select: STUDENT_IDENTITY_SELECT } },
      take: 100,
    });
  }

  async getCurrentTerm(tenantId: string) {
    return findTeacherCurrentTerm(this.prisma, tenantId);
  }
}
