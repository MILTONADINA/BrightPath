import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { Insight } from './insights.service';

/**
 * InsightsGeminiService — data gathering + Gemini AI call split from InsightsService.
 */
@Injectable()
export class InsightsGeminiService {
  private readonly logger = new Logger(InsightsGeminiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async gatherTenantData(tenantId: string) {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const attendanceWindow = {
      tenant_id: tenantId,
      created_at: { gte: thirtyDaysAgo },
    };
    const gradeWhere = {
      deleted_at: null,
      tenant_id: tenantId,
      created_at: { gte: thirtyDaysAgo },
    };
    // R101: exclude soft-deleted invoices from the AI finance metrics.
    const invoiceWhere = { tenant_id: tenantId, deleted_at: null };

    // Every figure is aggregated over the FULL matching set DB-side. A capped
    // findMany page was an unordered sample that silently truncated/biased the
    // principal-facing AI numbers for any tenant past the cap.
    const [
      tenant,
      studentCount,
      totalPresent,
      totalAbsent,
      gradeStats,
      failingStudents,
      invoiceStats,
      overdueCount,
    ] = await Promise.all([
      this.prisma.tenants.findUnique({
        where: { id: tenantId },
        select: { currency: true },
      }),
      this.prisma.students.count({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          current_status: 'active',
        },
      }),
      this.prisma.attendance_entries.count({
        where: { ...attendanceWindow, status: 'present' },
      }),
      this.prisma.attendance_entries.count({
        where: { ...attendanceWindow, status: 'absent' },
      }),
      this.prisma.grades.aggregate({
        where: gradeWhere,
        _avg: { percentage: true },
        _count: { _all: true },
      }),
      this.prisma.grades.count({
        where: { ...gradeWhere, percentage: { lt: 50 } },
      }),
      this.prisma.invoices.aggregate({
        where: invoiceWhere,
        _sum: { total_amount: true, amount_paid: true },
      }),
      this.prisma.invoices.count({
        where: { ...invoiceWhere, status: 'overdue' },
      }),
    ]);

    const attendanceRate =
      totalPresent + totalAbsent > 0
        ? Math.round((totalPresent / (totalPresent + totalAbsent)) * 100)
        : 0;

    const gradeCount = gradeStats._count._all;
    const avgScore =
      gradeCount > 0 ? Math.round(Number(gradeStats._avg.percentage || 0)) : 0;

    const totalInvoiced = Number(invoiceStats._sum.total_amount || 0);
    const totalCollected = Number(invoiceStats._sum.amount_paid || 0);
    const collectionRate =
      totalInvoiced > 0
        ? Math.round((totalCollected / totalInvoiced) * 100)
        : 0;

    return {
      currency: tenant?.currency ?? 'KES',
      studentCount,
      attendanceRate,
      totalPresent,
      totalAbsent,
      avgScore,
      gradeCount,
      collectionRate,
      totalInvoiced: Math.round(totalInvoiced),
      totalCollected: Math.round(totalCollected),
      outstanding: Math.round(totalInvoiced - totalCollected),
      overdueCount,
      failingStudents,
    };
  }

  async callGemini(data: Record<string, unknown>): Promise<Insight[]> {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    if (!apiKey) {
      this.logger.warn(
        'GEMINI_API_KEY not configured — returning fallback insights',
      );
      return this.buildFallbackFromData(data);
    }

    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `You are a school analytics assistant. Analyze this data and provide 3-5 actionable insights for the school principal. Be specific with numbers. Focus on: attendance patterns, academic performance trends, financial collection issues.

Data: ${JSON.stringify(data)}

Respond ONLY with valid JSON in this exact format (no markdown, no code fences):
{"insights":[{"category":"attendance","severity":"info","title":"...","description":"...","affectedCount":0}]}

Categories: attendance, academic, finance
Severities: info (normal), warning (needs attention), critical (urgent)`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    const jsonStr = text
      .replace(/^```json?\n?/i, '')
      .replace(/\n?```$/i, '')
      .trim();
    const parsed = JSON.parse(jsonStr) as { insights?: Insight[] };
    return parsed.insights ?? [];
  }

  buildFallbackFromData(data: Record<string, unknown>): Insight[] {
    const insights: Insight[] = [];
    const d = data as {
      currency?: string;
      attendanceRate: number;
      totalAbsent: number;
      avgScore: number;
      failingStudents: number;
      collectionRate: number;
      outstanding: number;
      overdueCount: number;
    };

    if (d.attendanceRate < 80) {
      insights.push({
        category: 'attendance',
        severity: d.attendanceRate < 70 ? 'critical' : 'warning',
        title: `Attendance rate is ${d.attendanceRate}%`,
        description: `${d.totalAbsent} absences recorded in the last 30 days. Consider following up with frequently absent students.`,
        affectedCount: d.totalAbsent,
      });
    }

    if (d.failingStudents > 0) {
      insights.push({
        category: 'academic',
        severity: d.failingStudents > 10 ? 'critical' : 'warning',
        title: `${d.failingStudents} students scoring below 50%`,
        description: `Average score across all subjects is ${d.avgScore}%. Consider extra support for struggling students.`,
        affectedCount: d.failingStudents,
      });
    }

    if (d.collectionRate < 80) {
      insights.push({
        category: 'finance',
        severity: d.collectionRate < 60 ? 'critical' : 'warning',
        title: `Fee collection at ${d.collectionRate}%`,
        description: `Outstanding balance: ${d.currency ?? 'KES'} ${d.outstanding?.toLocaleString()}. ${d.overdueCount} invoices are overdue.`,
        affectedCount: d.overdueCount,
      });
    }

    if (insights.length === 0) {
      insights.push({
        category: 'academic',
        severity: 'info',
        title: 'School performance is on track',
        description: `Attendance: ${d.attendanceRate}%, Average score: ${d.avgScore}%, Collection rate: ${d.collectionRate}%`,
        affectedCount: 0,
      });
    }

    return insights;
  }
}
