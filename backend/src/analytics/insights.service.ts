import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { InsightsGeminiService } from './insights-gemini.service';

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
  private readonly cache = new Map<
    string,
    { insights: Insight[]; expiresAt: number }
  >();
  /** Tenants whose last provider call failed. */
  private readonly failing = new Set<string>();
  private readonly CACHE_TTL = 3600_000;
  private readonly MAX_CALLS_PER_HOUR = 10;
  private readonly callCounts = new Map<
    string,
    { count: number; resetAt: number }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly geminiService: InsightsGeminiService,
  ) {}

  clearCache(tenantId: string) {
    this.cache.delete(tenantId);
  }

  async getInsights(tenantId: string): Promise<Insight[]> {
    if (!this.config.get<string>('GEMINI_API_KEY')?.trim()) {
      throw new ServiceUnavailableException({
        code: 'GEMINI_NOT_CONFIGURED',
        message: 'GEMINI_NOT_CONFIGURED',
      });
    }
    const cached = this.cache.get(tenantId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.insights;
    }

    if (!this.checkRateLimit(tenantId)) {
      this.logger.warn(`Rate limit exceeded for tenant ${tenantId}`);
      if (this.failing.has(tenantId)) {
        throw new ServiceUnavailableException({
          code: 'GEMINI_UNAVAILABLE',
          message: 'GEMINI_UNAVAILABLE',
        });
      }
      return cached?.insights ?? [];
    }

    const data = await this.geminiService.gatherTenantData(tenantId);
    try {
      const insights = await this.geminiService.callGemini(data);

      this.failing.delete(tenantId);
      this.cache.set(tenantId, {
        insights,
        expiresAt: Date.now() + this.CACHE_TTL,
      });
      return insights;
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException &&
        error.message === 'GEMINI_NOT_CONFIGURED'
      )
        throw error;
      this.logger.error(
        `Failed to generate insights for tenant ${tenantId}: ${String(error)}`,
      );
      // The response cannot mark an expired answer as stale, so none is served.
      this.failing.add(tenantId);
      throw new ServiceUnavailableException({
        code: 'GEMINI_UNAVAILABLE',
        message: 'GEMINI_UNAVAILABLE',
      });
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

  /** Exposed for tests — delegates to InsightsGeminiService */
  gatherTenantData(tenantId: string) {
    return this.geminiService.gatherTenantData(tenantId);
  }

  /** Exposed for tests — delegates to InsightsGeminiService */
  buildFallbackFromData(data: Record<string, unknown>): Insight[] {
    return this.geminiService.buildFallbackFromData(data);
  }

  async getFallbackInsights(tenantId: string): Promise<Insight[]> {
    try {
      const data = await this.gatherTenantData(tenantId);
      return this.buildFallbackFromData(data);
    } catch (error) {
      this.logger.error(
        'getFallbackInsights failed',
        error instanceof Error ? error.message : error,
      );
      return [
        {
          category: 'academic',
          severity: 'info',
          title: 'Insights unavailable',
          description: 'Unable to generate insights at this time.',
          affectedCount: 0,
        },
      ];
    }
  }
}
