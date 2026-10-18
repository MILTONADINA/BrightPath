import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  computeRiskScore,
  deriveStatus,
  statusWhere,
  type RiskFactor,
} from './analytics-risk.util';
import {
  type AnalyticsAccessContext,
  assertAnalyticsStudentAccess,
} from './analytics-access-scope.helper';
import { scopedRiskStudentNames } from './analytics-risk-scope.helper';

export interface StudentRiskScore {
  student_id: string;
  student_name?: string;
  risk_score: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  factors: RiskFactor[];
  calculated_at: string;
}

export interface RiskAlertItem {
  id: string;
  student_id: string;
  student_name?: string;
  alert_type: string;
  severity: string;
  description: string;
  status: 'new' | 'acknowledged' | 'resolved' | 'dismissed';
  created_at: string;
  acknowledged_at?: string;
  resolved_at?: string;
}

const iso = (d: Date | null): string => (d ?? new Date()).toISOString();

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

  async listAlerts(
    userId: string,
    status?: string,
    severity?: string,
    context?: AnalyticsAccessContext,
  ): Promise<RiskAlertItem[]> {
    const tenantId = context?.tenantId ?? (await this.tenant(userId));
    if (!tenantId) return [];
    const rows = await this.prisma.risk_alerts.findMany({
      where: {
        tenant_id: tenantId,
        ...statusWhere(status),
        ...(severity ? { severity } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 1000,
    });
    const names = await scopedRiskStudentNames(
      this.prisma,
      tenantId,
      rows.map((r) => r.student_id),
      context,
    );
    return rows
      .filter(
        (row) =>
          !context ||
          context.organizationScope.tenantWide ||
          names.has(row.student_id),
      )
      .map((r) => ({
        id: r.id,
        student_id: r.student_id,
        student_name: names.get(r.student_id),
        alert_type: r.alert_type,
        severity: r.severity,
        description: r.description ?? '',
        status: deriveStatus(r),
        created_at: iso(r.created_at),
        ...(r.acknowledged_at
          ? { acknowledged_at: iso(r.acknowledged_at) }
          : {}),
        ...(r.resolved_at ? { resolved_at: iso(r.resolved_at) } : {}),
      }));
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
