import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TeacherClassesService {
  constructor(private prisma: PrismaService) {}

  async getStaffId(userId: string, tenantId: string): Promise<string> {
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!staff) throw new NotFoundException('Teacher record not found for user');
    return staff.id;
  }

  async getStaffRecord(userId: string, tenantId: string) {
    return this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
      include: { profiles: true },
    });
  }

  async getTeacherClasses(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    return this.prisma.timetable_entries.findMany({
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
      take: 100,
    });
  }

  async getTimetable(userId: string, tenantId: string, date?: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const dayOfWeek = date
      ? new Date(date).toLocaleDateString('en-US', { weekday: 'long' })
      : new Date().toLocaleDateString('en-US', { weekday: 'long' });

    return this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId, day_of_week: dayOfWeek },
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
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        class_section_id: true,
        subject_id: true,
        class_sections: {
          select: {
            id: true,
            name: true,
            grade_levels: { select: { name: true } },
            _count: { select: { student_enrollments: true } },
          },
        },
        subjects: { select: { id: true, name: true } },
      },
      distinct: ['class_section_id', 'subject_id'],
      take: 100,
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

  async getClassRoster(classId: string, tenantId: string) {
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: { class_section_id: classId, tenant_id: tenantId, status: 'enrolled' },
      include: {
        students: { include: { profiles: { select: { full_name: true } } } },
      },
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
    const staffId = await this.getStaffId(userId, tenantId);
    const entries = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: { subject_id: true, subjects: { select: { id: true, name: true } } },
      distinct: ['subject_id'],
      take: 100,
    });
    return entries.map((e) => ({ id: e.subject_id, name: e.subjects?.name }));
  }

  async getTeacherCourses(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const entries = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        subject_id: true,
        subjects: { select: { id: true, name: true } },
        class_section_id: true,
        class_sections: { select: { id: true, name: true } },
      },
      distinct: ['subject_id'],
      take: 100,
    });
    const map = new Map<string, { course_id: string; course_name: string; classes: { id: string; name: string }[] }>();
    for (const e of entries) {
      if (!e.subject_id) continue;
      if (!map.has(e.subject_id)) {
        map.set(e.subject_id, { course_id: e.subject_id, course_name: e.subjects?.name ?? '', classes: [] });
      }
      if (e.class_section_id && e.class_sections) {
        map.get(e.subject_id)!.classes.push({ id: e.class_section_id, name: e.class_sections.name });
      }
    }
    return Array.from(map.values());
  }

  async getClassesAndSubjects(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const entries = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        class_section_id: true,
        class_sections: { select: { id: true, name: true } },
        subject_id: true,
        subjects: { select: { id: true, name: true } },
      },
      take: 100,
    });
    const classesMap = new Map<string, { id: string; name: string }>();
    const subjectsMap = new Map<string, { id: string; name: string }>();
    for (const e of entries) {
      if (e.class_section_id && e.class_sections) {
        classesMap.set(e.class_section_id, { id: e.class_section_id, name: e.class_sections.name });
      }
      if (e.subject_id && e.subjects) {
        subjectsMap.set(e.subject_id, { id: e.subject_id, name: e.subjects.name });
      }
    }
    return { classes: Array.from(classesMap.values()), subjects: Array.from(subjectsMap.values()) };
  }

  async getTeacherStats(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const classCount = await this.prisma.timetable_entries
      .groupBy({ by: ['class_section_id'], where: { teacher_id: staffId, tenant_id: tenantId }, _count: true })
      .then((r) => r.length);
    const classes = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: { class_section_id: true },
      distinct: ['class_section_id'],
      take: 100,
    });
    const studentCount = await this.prisma.student_enrollments.count({
      where: { class_section_id: { in: classes.map((c) => c.class_section_id) }, tenant_id: tenantId, status: 'enrolled' },
    });
    const pendingAssignments = await this.prisma.assignment_submissions.count({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId }, status: 'pending' },
    });
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const upcomingClasses = await this.prisma.timetable_entries.count({
      where: { teacher_id: staffId, tenant_id: tenantId, day_of_week: today },
    });
    return { classCount, studentCount, pendingAssignments, upcomingClasses };
  }

  async getClassEnrollments(classId: string, tenantId: string) {
    return this.prisma.student_enrollments.findMany({
      where: { class_section_id: classId, tenant_id: tenantId, status: 'enrolled' },
      include: { students: { include: { profiles: { select: { full_name: true } } } } },
      take: 100,
    });
  }

  async getCurrentTerm(tenantId: string) {
    const now = new Date();
    return this.prisma.terms.findFirst({
      where: { tenant_id: tenantId, start_date: { lte: now }, end_date: { gte: now } },
      orderBy: { start_date: 'desc' },
    });
  }

  async getTeacherStudents(userId: string, tenantId: string) {
    const staffId = await this.getStaffId(userId, tenantId);
    const classes = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: { class_section_id: true },
      distinct: ['class_section_id'],
      take: 100,
    });
    const classIds = classes.map((c) => c.class_section_id);
    return this.prisma.student_enrollments.findMany({
      where: { class_section_id: { in: classIds }, tenant_id: tenantId, status: 'enrolled' },
      include: {
        students: { include: { profiles: { select: { full_name: true } } } },
        class_sections: { select: { name: true } },
      },
      take: 100,
    });
  }
}
