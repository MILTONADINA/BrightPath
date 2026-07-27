import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from './enrollment-status';

/** One entry in a student's aggregated activity feed. */
export interface StudentActivityItem {
  id: string;
  type: 'grade' | 'attendance' | 'payment';
  description: string;
  timestamp: string;
  score?: string;
  amount?: string;
}

const SOURCE_CAP = 50;
const FEED_CAP = 100;

/**
 * Read-only feeds for the student detail pages: an aggregated activity log
 * (grades + attendance + payments) and the student's current class section.
 * tenant_id is always derived from the caller's JWT so a caller cannot read
 * another tenant's data; a caller with no tenant gets an honest empty result.
 */
@Injectable()
export class StudentsPagesService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Merged, newest-first activity feed for a student (capped). */
  async activities(
    userId: string,
    studentId: string,
  ): Promise<StudentActivityItem[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const scope = { tenant_id: tenantId, student_id: studentId };

    const [grades, attendance, payments] = await Promise.all([
      this.prisma.grades.findMany({
        where: { ...scope, deleted_at: null },
        select: {
          id: true,
          marks_obtained: true,
          max_marks: true,
          letter_grade: true,
          created_at: true,
          subjects: { select: { name: true } },
        },
        orderBy: { created_at: 'desc' },
        take: SOURCE_CAP,
      }),
      this.prisma.attendance.findMany({
        where: scope,
        select: { id: true, status: true, date: true, created_at: true },
        orderBy: { date: 'desc' },
        take: SOURCE_CAP,
      }),
      this.prisma.payments.findMany({
        where: { ...scope, deleted_at: null },
        select: {
          id: true,
          amount: true,
          currency: true,
          payment_method: true,
          payment_date: true,
          created_at: true,
        },
        orderBy: { payment_date: 'desc' },
        take: SOURCE_CAP,
      }),
    ]);

    const items: StudentActivityItem[] = [
      ...grades.map((g) => this.mapGrade(g)),
      ...attendance.map((a) => this.mapAttendance(a)),
      ...payments.map((p) => this.mapPayment(p)),
    ];

    return items
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, FEED_CAP);
  }

  private mapGrade(g: {
    id: string;
    marks_obtained: unknown;
    max_marks: number;
    letter_grade: string | null;
    created_at: Date;
    subjects: { name: string } | null;
  }): StudentActivityItem {
    const marks = Number(g.marks_obtained ?? 0);
    const subject = g.subjects?.name ?? 'a subject';
    return {
      id: `grade-${g.id}`,
      type: 'grade',
      description: `Grade recorded for ${subject}`,
      timestamp: g.created_at.toISOString(),
      score: g.letter_grade
        ? `${marks}/${g.max_marks} (${g.letter_grade})`
        : `${marks}/${g.max_marks}`,
    };
  }

  private mapAttendance(a: {
    id: string;
    status: string;
    date: Date;
    created_at: Date | null;
  }): StudentActivityItem {
    return {
      id: `attendance-${a.id}`,
      type: 'attendance',
      description: `Marked ${a.status}`,
      timestamp: (a.created_at ?? a.date).toISOString(),
    };
  }

  private mapPayment(p: {
    id: string;
    amount: unknown;
    currency: string | null;
    payment_method: string;
    payment_date: Date;
    created_at: Date;
  }): StudentActivityItem {
    const amount = Number(p.amount ?? 0);
    return {
      id: `payment-${p.id}`,
      type: 'payment',
      description: `Payment received (${p.payment_method})`,
      timestamp: p.created_at.toISOString(),
      amount: `${p.currency ?? 'KES'} ${amount.toFixed(2)}`,
    };
  }

  /** The student's current class section id, or null when unenrolled. */
  async classSection(
    userId: string,
    studentId: string,
  ): Promise<{ class_section_id: string } | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        // "Current" must exclude completed / withdrawn / transferred history;
        // otherwise timetable consumers reopen the student's former section.
        status: { in: ENROLLED_STATUSES },
        deleted_at: null,
      },
      orderBy: { created_at: 'desc' },
      select: { class_section_id: true },
    });
    return enrollment
      ? { class_section_id: enrollment.class_section_id }
      : null;
  }
}
