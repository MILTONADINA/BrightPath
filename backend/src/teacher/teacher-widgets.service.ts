import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import type {
  ClassPerformanceWidget,
  GradingTaskWidget,
  UpcomingClassWidget,
} from './teacher-widgets.types';

const PASS_MARK = 50;
const hhmm = (d: Date | null): string =>
  d ? d.toISOString().slice(11, 16) : '';

/** Teacher dashboard widgets: class performance, grading backlog, today's classes. */
@Injectable()
export class TeacherWidgetsService {
  constructor(private readonly prisma: PrismaService) {}

  private async context(
    userId: string,
  ): Promise<{ tenantId: string; staffId: string } | null> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const tenantId = profile?.tenant_id ?? null;
    if (!tenantId) return null;
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!staff) return null;
    return { tenantId, staffId: staff.id };
  }

  /** Average score + roster size per class the teacher teaches. */
  async classPerformance(userId: string): Promise<ClassPerformanceWidget[]> {
    const ctx = await this.context(userId);
    if (!ctx) return [];
    const { tenantId, staffId } = ctx;
    const sections = await this.prisma.timetable_entries.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires the complete
      // teacher timetable before Prisma's in-memory distinct; a raw-row take
      // lets repeated periods hide later classes from the aggregate.
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        class_section_id: true,
        class_sections: {
          select: {
            name: true,
            _count: {
              select: {
                student_enrollments: {
                  where: {
                    deleted_at: null,
                    status: { in: ENROLLED_STATUSES },
                  },
                },
              },
            },
          },
        },
      },
      distinct: ['class_section_id'],
    });
    if (!sections.length) return [];
    const classIds = sections.map((s) => s.class_section_id);
    const avgByClass = await this.prisma.grades.groupBy({
      by: ['class_section_id'],
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        class_section_id: { in: classIds },
      },
      _avg: { percentage: true },
    });
    const avgMap = new Map(
      avgByClass.map((g) => [
        g.class_section_id,
        Number(g._avg.percentage ?? 0),
      ]),
    );
    return sections.map((s) => {
      const average =
        Math.round((avgMap.get(s.class_section_id) ?? 0) * 100) / 100;
      return {
        name: s.class_sections?.name ?? '',
        students: s.class_sections?._count?.student_enrollments ?? 0,
        average,
        // No prior-period snapshot to diff against; approximate direction from
        // whether the class is above the pass mark.
        trend: average >= PASS_MARK ? ('up' as const) : ('down' as const),
      };
    });
  }

  /** The teacher's assignments that have submissions awaiting grading. */
  async gradingTasks(userId: string): Promise<GradingTaskWidget[]> {
    const ctx = await this.context(userId);
    if (!ctx) return [];
    const { tenantId } = ctx;
    const assignments = await this.prisma.lms_assignments.findMany({
      // INV-TRUTH-004: pending existence qualifies assignments before take:100;
      // fully graded rows must not consume the task widget's final page.
      where: {
        created_by: userId,
        tenant_id: tenantId,
        assignment_submissions: {
          some: {
            tenant_id: tenantId,
            status: { in: ['submitted', 'late'] },
          },
        },
      },
      orderBy: { due_date: 'asc' },
      take: 100,
      select: {
        id: true,
        title: true,
        due_date: true,
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
    });
    if (!assignments.length) return [];
    const grouped = await this.prisma.assignment_submissions.groupBy({
      by: ['assignment_id', 'status'],
      where: {
        tenant_id: tenantId,
        assignment_id: { in: assignments.map((a) => a.id) },
      },
      _count: { _all: true },
    });
    const totals = new Map<string, { total: number; pending: number }>();
    for (const g of grouped) {
      const acc = totals.get(g.assignment_id) ?? { total: 0, pending: 0 };
      acc.total += g._count._all;
      if (g.status === 'submitted' || g.status === 'late')
        acc.pending += g._count._all;
      totals.set(g.assignment_id, acc);
    }
    return assignments.map((a) => {
      const t = totals.get(a.id) ?? { total: 0, pending: 0 };
      return {
        id: a.id,
        assessment: a.title,
        class: a.classes?.name ?? '',
        subject: a.subjects?.name ?? '',
        submitted: t.total,
        total: t.total,
        pending: t.pending,
        deadline: a.due_date?.toISOString() ?? '',
      };
    });
  }

  /** Today's timetable entries for the teacher (tenant-timezone weekday). */
  async upcomingClasses(userId: string): Promise<UpcomingClassWidget[]> {
    const ctx = await this.context(userId);
    if (!ctx) return [];
    const { tenantId, staffId } = ctx;
    const tz = await resolveTenantTimezone(this.prisma, tenantId);
    const day = new Date()
      .toLocaleDateString('en-US', { weekday: 'long', timeZone: tz })
      .toLowerCase();
    const entries = await this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId, day_of_week: day },
      orderBy: { start_time: 'asc' },
      take: 100,
      select: {
        id: true,
        start_time: true,
        end_time: true,
        day_of_week: true,
        room: true,
        subjects: { select: { name: true } },
        class_sections: { select: { name: true } },
      },
    });
    return entries.map((e) => ({
      id: e.id,
      start_time: hhmm(e.start_time),
      end_time: hhmm(e.end_time),
      day_of_week: e.day_of_week,
      room: e.room ?? '',
      subject: { name: e.subjects?.name ?? '' },
      class: { name: e.class_sections?.name ?? '' },
    }));
  }
}
