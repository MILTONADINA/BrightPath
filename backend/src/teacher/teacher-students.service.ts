import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherClassesService } from './teacher-classes.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * TeacherStudentsService — student/course/stats methods split from TeacherClassesService.
 */
@Injectable()
export class TeacherStudentsService {
  constructor(
    private prisma: PrismaService,
    private classesService: TeacherClassesService,
  ) {}

  async getTeacherCourses(userId: string, tenantId: string) {
    const staffId = await this.classesService.getStaffId(userId, tenantId);
    const entries = await this.prisma.timetable_entries.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires every timetable
      // row before course grouping; one teacher's timetable bounds the read.
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        subject_id: true,
        subjects: { select: { id: true, name: true } },
        class_section_id: true,
        class_sections: { select: { id: true, name: true } },
      },
    });
    const map = new Map<
      string,
      {
        course_id: string;
        course_name: string;
        classes: { id: string; name: string }[];
      }
    >();
    for (const e of entries) {
      if (!e.subject_id) continue;
      if (!map.has(e.subject_id)) {
        map.set(e.subject_id, {
          course_id: e.subject_id,
          course_name: e.subjects?.name ?? '',
          classes: [],
        });
      }
      if (e.class_section_id && e.class_sections) {
        const classes = map.get(e.subject_id)!.classes;
        if (!classes.some(({ id }) => id === e.class_section_id)) {
          classes.push({
            id: e.class_section_id,
            name: e.class_sections.name,
          });
        }
      }
    }
    return Array.from(map.values());
  }

  async getClassesAndSubjects(userId: string, tenantId: string) {
    const staffId = await this.classesService.getStaffId(userId, tenantId);
    const entries = await this.prisma.timetable_entries.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires every timetable
      // row before the class/subject maps discard nulls and duplicates.
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        class_section_id: true,
        class_sections: { select: { id: true, name: true } },
        subject_id: true,
        subjects: { select: { id: true, name: true } },
      },
    });
    const classesMap = new Map<string, { id: string; name: string }>();
    const subjectsMap = new Map<string, { id: string; name: string }>();
    for (const e of entries) {
      if (e.class_section_id && e.class_sections) {
        classesMap.set(e.class_section_id, {
          id: e.class_section_id,
          name: e.class_sections.name,
        });
      }
      if (e.subject_id && e.subjects) {
        subjectsMap.set(e.subject_id, {
          id: e.subject_id,
          name: e.subjects.name,
        });
      }
    }
    return {
      classes: Array.from(classesMap.values()),
      subjects: Array.from(subjectsMap.values()),
    };
  }

  async getTeacherStats(userId: string, tenantId: string) {
    const staffId = await this.classesService.getStaffId(userId, tenantId);
    // INV-TRUTH-004: the grouped rows are already the complete unique class
    // set; reuse them for both the count and the enrollment aggregate.
    const classes = await this.prisma.timetable_entries.groupBy({
      by: ['class_section_id'],
      where: { teacher_id: staffId, tenant_id: tenantId },
      _count: true,
    });
    const classCount = classes.length;
    const studentCount = await this.prisma.student_enrollments.count({
      where: {
        deleted_at: null,
        class_section_id: { in: classes.map((c) => c.class_section_id) },
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
      },
    });
    const pendingAssignments = await this.prisma.assignment_submissions.count({
      where: {
        lms_assignments: { created_by: userId, tenant_id: tenantId },
        // Turned-in but not yet graded/returned — the real grading backlog.
        // There is no 'pending' status (draft|submitted|late|graded|returned).
        status: { in: ['submitted', 'late'] },
      },
    });
    // R70-09: weekday in the tenant timezone, not server-UTC (see util).
    const tz = await resolveTenantTimezone(this.prisma, tenantId);
    const today = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      timeZone: tz,
    });
    const upcomingClasses = await this.prisma.timetable_entries.count({
      // day_of_week is stored lowercase (DTO enum) — lowercase the localized
      // weekday ("Monday") or the count is always 0.
      where: {
        teacher_id: staffId,
        tenant_id: tenantId,
        day_of_week: today.toLowerCase(),
      },
    });
    return { classCount, studentCount, pendingAssignments, upcomingClasses };
  }

  async getTeacherStudents(userId: string, tenantId: string) {
    const staffId = await this.classesService.getStaffId(userId, tenantId);
    const classes = await this.prisma.timetable_entries.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires every teacher
      // class before the enrollment query; one timetable bounds this read.
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: { class_section_id: true },
      distinct: ['class_section_id'],
    });
    const classIds = classes.map((c) => c.class_section_id);
    return this.prisma.student_enrollments.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires the complete
      // active roster for the already-bounded teacher class-id in-list.
      where: {
        deleted_at: null,
        class_section_id: { in: classIds },
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
      },
      include: {
        // SECURITY: clamp the OUTER students row to identity fields. A bare
        // `include` with only a nested profiles select still ships the FULL
        // students row (date_of_birth/national_id/guardian_*/special_needs/
        // notes/address) to TEACHER/ADMIN. STUDENT_IDENTITY_SELECT projects
        // only id/first_name/last_name/admission_number + profiles.full_name.
        students: { select: STUDENT_IDENTITY_SELECT },
        class_sections: { select: { name: true } },
      },
    });
  }
}
