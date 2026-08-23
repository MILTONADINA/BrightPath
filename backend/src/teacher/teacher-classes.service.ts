import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone, startOfTenantLocalDay } from '../common/tenant-timezone.util'; // prettier-ignore
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { TeacherCaller } from './teacher-caller';
import { assertCallerOwnsClass } from './teacher-class-ownership';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { PROFILE_APPLIED_SELECT } from '../common/applied-schema-selects';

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

  async getTeacherClasses(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    return this.prisma.timetable_entries.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 — Prisma distinct runs after raw-row take, so repeated periods require this complete teacher timetable.
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        class_section_id: true,
        subject_id: true,
        class_sections: {
          select: {
            id: true,
            name: true,
            grade_levels: { select: { name: true } },
          },
        },
        subjects: { select: { id: true, name: true, code: true } },
      },
      distinct: ['class_section_id', 'subject_id'],
    });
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

  async getMyClasses(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const entries = await this.prisma.timetable_entries.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires every teacher-owned pair; this complete set is reused as authorization scope.
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        class_section_id: true,
        subject_id: true,
        class_sections: {
          select: {
            id: true,
            name: true,
            grade_levels: { select: { name: true } },
            _count: {
              select: {
                student_enrollments: { where: { deleted_at: null } },
              },
            },
          },
        },
        subjects: { select: { id: true, name: true } },
      },
      distinct: ['class_section_id', 'subject_id'],
    });
    return entries.map((e) => ({
      class_id: e.class_section_id,
      class_name: e.class_sections?.name,
      subject_id: e.subject_id,
      subject_name: e.subjects?.name,
      grade_level_name: e.class_sections?.grade_levels?.name,
      student_count: e.class_sections?._count?.student_enrollments ?? 0,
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

  async getTeacherSubjects(userId: string, tenantId: string) {
    // A user with no teacher/staff record simply has no subjects: return [] so
    // the portal Subject[]/TeacherCourse[] contract is satisfied gracefully
    // (rather than a 404 "Teacher record not found").
    const staffId = await this.getStaffIdOrNull(userId, tenantId);
    if (!staffId) return [];
    const entries = await this.prisma.timetable_entries.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 — Prisma distinct runs after raw-row take, so repeated periods require this complete teacher timetable.
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        subject_id: true,
        subjects: {
          select: { id: true, name: true, code: true, category: true },
        },
      },
      distinct: ['subject_id'],
    });
    // Shape satisfies both portal consumers: Subject ({id,name,code,category})
    // and TeacherCourse ({id,name,subject_id}).
    return entries.map((e) => ({
      id: e.subject_id,
      name: e.subjects?.name ?? '',
      code: e.subjects?.code ?? '',
      category: e.subjects?.category ?? null,
      subject_id: e.subject_id,
    }));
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
    const startOfToday = await startOfTenantLocalDay(this.prisma, tenantId);
    return this.prisma.terms.findFirst({
      where: {
        tenant_id: tenantId,
        start_date: { lte: startOfToday },
        end_date: { gte: startOfToday },
      },
      orderBy: { start_date: 'desc' },
    });
  }
}
