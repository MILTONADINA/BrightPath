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

    const [studentCount, attendanceRecords, grades, _payments, invoices] =
      await Promise.all([
        this.prisma.students.count({
          where: { tenant_id: tenantId, current_status: 'active' },
        }),
        this.prisma.attendance_entries.findMany({
          where: { tenant_id: tenantId, created_at: { gte: thirtyDaysAgo } },
          select: { status: true, created_at: true },
          take: 500,
        }),
        this.prisma.grades.findMany({
          where: {
            deleted_at: null,
            tenant_id: tenantId,
            created_at: { gte: thirtyDaysAgo },
          },
          select: { marks_obtained: true, max_marks: true },
          take: 500,
        }),
        this.prisma.payments.findMany({
          where: { tenant_id: tenantId, created_at: { gte: thirtyDaysAgo } },
          select: { amount: true, status: true },
          take: 500,
        }),
        this.prisma.invoices.findMany({
          where: { tenant_id: tenantId },
          select: {
            total_amount: true,
            amount_paid: true,
            balance: true,
            status: true,
          },
          take: 500,
        }),
      ]);

    const totalPresent = attendanceRecords.filter(
      (a) => a.status === 'present',
    ).length;
    const totalAbsent = attendanceRecords.filter(
      (a) => a.status === 'absent',
    ).length;
    const attendanceRate =
      totalPresent + totalAbsent > 0
        ? Math.round((totalPresent / (totalPresent + totalAbsent)) * 100)
        : 0;

    const avgScore =
      grades.length > 0
        ? Math.round(
            grades.reduce(
              (sum, g) =>
                sum +
                (Number(g.marks_obtained) / Number(g.max_marks || 100)) * 100,
              0,
            ) / grades.length,
          )
        : 0;

    const totalInvoiced = invoices.reduce(
      (sum, i) => sum + Number(i.total_amount || 0),
      0,
    );
    const totalCollected = invoices.reduce(
      (sum, i) => sum + Number(i.amount_paid || 0),
      0,
    );
    const collectionRate =
      totalInvoiced > 0
        ? Math.round((totalCollected / totalInvoiced) * 100)
        : 0;
    const overdueCount = invoices.filter((i) => i.status === 'overdue').length;

    return {
      studentCount,
      attendanceRate,
      totalPresent,
      totalAbsent,
      avgScore,
      gradeCount: grades.length,
      collectionRate,
      totalInvoiced: Math.round(totalInvoiced),
      totalCollected: Math.round(totalCollected),
      outstanding: Math.round(totalInvoiced - totalCollected),
      overdueCount,
      failingStudents: grades.filter(
        (g) =>
          (Number(g.marks_obtained) / Number(g.max_marks || 100)) * 100 < 50,
      ).length,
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
        description: `Outstanding balance: KES ${d.outstanding?.toLocaleString()}. ${d.overdueCount} invoices are overdue.`,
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
