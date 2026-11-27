import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { computeRiskScore, type RiskFactor } from './analytics-risk.util';
import {
  type AnalyticsAccessContext,
  assertAnalyticsStudentAccess,
} from './analytics-access-scope.helper';
import {
  emptyKeysetPage,
  type KeysetPage,
} from './analytics-keyset-page.helper';
import { listScopedRiskAlertWindow } from './analytics-risk-alerts-page.helper';
import {
  toRiskAlertCueRow,
  type RiskAlertCueRow,
} from './legacy-risk-alert-cue.helper';

export interface StudentRiskScore {
  student_id: string;
  student_name?: string;
  risk_score: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  factors: RiskFactor[];
  calculated_at: string;
}

/**
 * Risk-analytics reads/computes: lists risk_alerts and derives per-student risk
 * scores from real attendance + grade signals. Every query is tenant-scoped;
 * an absent tenant yields an honest empty/zeroed result.
 */
@Injectable()
export class AnalyticsRiskService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * FR-007: legacy risk_alerts rows listed as review-required cues. No
   * severity, score or level is read into the response; the state comes from
   * the legacy acknowledge/resolve flags and is never CONFIRMED_BY_HUMAN.
   */
  async listAlerts(
    userId: string,
    status?: string,
    context?: AnalyticsAccessContext,
    paging?: { limit?: number; after?: string },
  ): Promise<KeysetPage<RiskAlertCueRow>> {
    const tenantId = context?.tenantId ?? (await this.tenant(userId));
    if (!tenantId) return emptyKeysetPage(paging);
    const { rows, meta } = await listScopedRiskAlertWindow(
      this.prisma,
      tenantId,
      { status },
      context,
      paging,
    );
    return { data: rows.map(toRiskAlertCueRow), meta };
  }

  private async signals(
    tenantId: string,
    studentId: string,
  ): Promise<{ rate: number | null; avg: number | null }> {
    const [present, total, grades] = await Promise.all([
      this.prisma.attendance.count({
        where: {
          tenant_id: tenantId,
          student_id: studentId,
          status: 'present',
        },
      }),
      this.prisma.attendance.count({
        where: { tenant_id: tenantId, student_id: studentId },
      }),
      this.prisma.grades.aggregate({
        _avg: { percentage: true },
        _count: { _all: true },
        where: { tenant_id: tenantId, student_id: studentId, deleted_at: null },
      }),
    ]);
    return {
      rate: total > 0 ? (present / total) * 100 : null,
      avg: grades._count._all > 0 ? Number(grades._avg.percentage ?? 0) : null,
    };
  }

  async calculate(
    userId: string,
    studentId: string,
    context?: AnalyticsAccessContext,
  ): Promise<StudentRiskScore> {
    const now = new Date().toISOString();
    const empty: StudentRiskScore = {
      student_id: studentId,
      risk_score: 0,
      risk_level: 'low',
      factors: [],
      calculated_at: now,
    };
    const tenantId = context?.tenantId ?? (await this.tenant(userId));
    if (!tenantId) return empty;
    const student = context
      ? await assertAnalyticsStudentAccess(this.prisma, context, studentId)
      : await this.prisma.students.findFirst({
          where: { id: studentId, tenant_id: tenantId, deleted_at: null },
          select: { first_name: true, last_name: true },
        });
    if (!student) return empty;
    const { rate, avg } = await this.signals(tenantId, studentId);
    return {
      student_id: studentId,
      student_name: `${student.first_name} ${student.last_name}`.trim(),
      ...computeRiskScore(rate, avg),
      calculated_at: now,
    };
  }

  async calculateBulk(
    userId: string,
    studentIds: string[],
    context?: AnalyticsAccessContext,
  ): Promise<StudentRiskScore[]> {
    const tenantId = context?.tenantId ?? (await this.tenant(userId));
    if (!tenantId) return [];
    const students = context
      ? await Promise.all(
          [...new Set(studentIds)].map((studentId) =>
            assertAnalyticsStudentAccess(this.prisma, context, studentId),
          ),
        )
      : await this.prisma.students.findMany({
          where: {
            tenant_id: tenantId,
            deleted_at: null,
            id: { in: [...new Set(studentIds)] },
          },
          select: { id: true, first_name: true, last_name: true },
          take: 1000,
        });
    const now = new Date().toISOString();
    const out: StudentRiskScore[] = [];
    for (const s of students) {
      const { rate, avg } = await this.signals(tenantId, s.id);
      out.push({
        student_id: s.id,
        student_name: `${s.first_name} ${s.last_name}`.trim(),
        ...computeRiskScore(rate, avg),
        calculated_at: now,
      });
    }
    return out;
  }
}
