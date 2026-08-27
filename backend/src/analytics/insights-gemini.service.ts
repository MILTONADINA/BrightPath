import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { Insight } from './insights.service';
import { gatherInsightsTenantData } from './insights-tenant-data.helper';

/** Group an already-validated exact decimal string without an IEEE conversion. */
function formatExactMoneyText(value: string): string {
  const [whole, fraction] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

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
    return gatherInsightsTenantData(this.prisma, tenantId);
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
      outstanding: string;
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
      const outstanding =
        typeof d.outstanding === 'string'
          ? formatExactMoneyText(d.outstanding)
          : 'unavailable';
      insights.push({
        category: 'finance',
        severity: d.collectionRate < 60 ? 'critical' : 'warning',
        title: `Fee collection at ${d.collectionRate}%`,
        description: `Outstanding balance: ${d.currency ?? 'KES'} ${outstanding}. ${d.overdueCount} invoices are overdue.`,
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
