import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

export interface Insight {
  category: 'attendance' | 'academic' | 'finance';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  affectedCount: number;
}

/**
 * AI-powered school insights using Google Gemini free tier.
 * Rate: 15 req/min, 1M tokens/day — cached for 1 hour per tenant.
 */
@Injectable()
export class InsightsService {
  private readonly logger = new Logger(InsightsService.name);
  private readonly cache = new Map<string, { insights: Insight[]; expiresAt: number }>();
  private readonly CACHE_TTL = 3600_000; // 1 hour
  private readonly MAX_CALLS_PER_HOUR = 10;
  private readonly callCounts = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  clearCache(tenantId: string) {
    this.cache.delete(tenantId);
  }

  async getInsights(tenantId: string): Promise<Insight[]> {
    // Check cache first
    const cached = this.cache.get(tenantId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.insights;
    }

    // Rate limit per tenant
    if (!this.checkRateLimit(tenantId)) {
      this.logger.warn(`Rate limit exceeded for tenant ${tenantId}`);
      return cached?.insights ?? [];
    }

    try {
      // Gather summary data
      const data = await this.gatherTenantData(tenantId);

      // Call Gemini
      const insights = await this.callGemini(data);

      // Cache results
      this.cache.set(tenantId, {
        insights,
        expiresAt: Date.now() + this.CACHE_TTL,
      });

      return insights;
    } catch (error) {
      this.logger.error(`Failed to generate insights for tenant ${tenantId}: ${error}`);
      return cached?.insights ?? this.getFallbackInsights(tenantId);
    }
  }

  private checkRateLimit(tenantId: string): boolean {
    const now = Date.now();
    const entry = this.callCounts.get(tenantId);

    if (!entry || entry.resetAt < now) {
      this.callCounts.set(tenantId, { count: 1, resetAt: now + 3600_000 });
      return true;
    }

    if (entry.count >= this.MAX_CALLS_PER_HOUR) return false;
    entry.count++;
    return true;
  }

  private async gatherTenantData(tenantId: string) {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [studentCount, attendanceRecords, grades, payments, invoices] = await Promise.all([
      this.prisma.students.count({ where: { tenant_id: tenantId, current_status: 'active' } }),
      this.prisma.attendance_entries.findMany({
        where: { tenant_id: tenantId, created_at: { gte: thirtyDaysAgo } },
        select: { status: true, created_at: true },
        take: 5000,
      }),
      this.prisma.grades.findMany({
        where: { tenant_id: tenantId, created_at: { gte: thirtyDaysAgo } },
        select: { marks_obtained: true, max_marks: true },
        take: 2000,
      }),
      this.prisma.payments.findMany({
        where: { tenant_id: tenantId, created_at: { gte: thirtyDaysAgo } },
        select: { amount: true, status: true },
        take: 1000,
      }),
      this.prisma.invoices.findMany({
        where: { tenant_id: tenantId },
        select: { total_amount: true, amount_paid: true, balance: true, status: true },
        take: 1000,
      }),
    ]);

    const totalPresent = attendanceRecords.filter(a => a.status === 'present').length;
    const totalAbsent = attendanceRecords.filter(a => a.status === 'absent').length;
    const attendanceRate = totalPresent + totalAbsent > 0
      ? Math.round((totalPresent / (totalPresent + totalAbsent)) * 100)
      : 0;

    const avgScore = grades.length > 0
      ? Math.round(grades.reduce((sum, g) => sum + ((Number(g.marks_obtained) / Number(g.max_marks || 100)) * 100), 0) / grades.length)
      : 0;

    const totalInvoiced = invoices.reduce((sum, i) => sum + Number(i.total_amount || 0), 0);
    const totalCollected = invoices.reduce((sum, i) => sum + Number(i.amount_paid || 0), 0);
    const collectionRate = totalInvoiced > 0 ? Math.round((totalCollected / totalInvoiced) * 100) : 0;
    const overdueCount = invoices.filter(i => i.status === 'overdue').length;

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
      failingStudents: grades.filter(g => (Number(g.marks_obtained) / Number(g.max_marks || 100)) * 100 < 50).length,
    };
  }

  private async callGemini(data: Record<string, unknown>): Promise<Insight[]> {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    if (!apiKey) {
      this.logger.warn('GEMINI_API_KEY not configured — returning fallback insights');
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

    // Parse JSON — handle potential markdown code fences
    const jsonStr = text.replace(/^```json?\n?/i, '').replace(/\n?```$/i, '').trim();
    const parsed = JSON.parse(jsonStr);
    return (parsed.insights || []) as Insight[];
  }

  private buildFallbackFromData(data: Record<string, unknown>): Insight[] {
    const insights: Insight[] = [];
    const d = data as {
      attendanceRate: number; totalAbsent: number; avgScore: number;
      failingStudents: number; collectionRate: number; outstanding: number; overdueCount: number;
    };

    if (d.attendanceRate < 80) {
      insights.push({
        category: 'attendance', severity: d.attendanceRate < 70 ? 'critical' : 'warning',
        title: `Attendance rate is ${d.attendanceRate}%`,
        description: `${d.totalAbsent} absences recorded in the last 30 days. Consider following up with frequently absent students.`,
        affectedCount: d.totalAbsent,
      });
    }

    if (d.failingStudents > 0) {
      insights.push({
        category: 'academic', severity: d.failingStudents > 10 ? 'critical' : 'warning',
        title: `${d.failingStudents} students scoring below 50%`,
        description: `Average score across all subjects is ${d.avgScore}%. Consider extra support for struggling students.`,
        affectedCount: d.failingStudents,
      });
    }

    if (d.collectionRate < 80) {
      insights.push({
        category: 'finance', severity: d.collectionRate < 60 ? 'critical' : 'warning',
        title: `Fee collection at ${d.collectionRate}%`,
        description: `Outstanding balance: KES ${d.outstanding?.toLocaleString()}. ${d.overdueCount} invoices are overdue.`,
        affectedCount: d.overdueCount,
      });
    }

    if (insights.length === 0) {
      insights.push({
        category: 'academic', severity: 'info',
        title: 'School performance is on track',
        description: `Attendance: ${d.attendanceRate}%, Average score: ${d.avgScore}%, Collection rate: ${d.collectionRate}%`,
        affectedCount: 0,
      });
    }

    return insights;
  }

  private async getFallbackInsights(tenantId: string): Promise<Insight[]> {
    try {
      const data = await this.gatherTenantData(tenantId);
      return this.buildFallbackFromData(data);
    } catch (error) {
      this.logger.error('getFallbackInsights failed', error instanceof Error ? error.message : error);
      return [{ category: 'academic', severity: 'info', title: 'Insights unavailable', description: 'Unable to generate insights at this time.', affectedCount: 0 }];
    }
  }
}
