import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type IntegrationHealthStatus =
  | 'operational'
  | 'degraded'
  | 'down'
  | 'not_configured';

export interface IntegrationHealth {
  id: string;
  name: string;
  description: string;
  category: 'payment' | 'sms' | 'email' | 'storage' | 'auth';
  status: IntegrationHealthStatus;
  configured: boolean;
  response_time_ms: number | null;
  last_checked_at: string;
  last_error?: string;
}

/**
 * Reports HONEST third-party integration health derived from real signals the
 * backend actually has — never fabricated statuses or random latencies.
 *
 * - Supabase (DB/auth): a real `SELECT 1` round-trip → operational/degraded/down
 *   with the measured latency.
 * - Email (Resend) / SMS (Africa's Talking): reported `operational` when their
 *   credentials are present, `not_configured` otherwise. We do not claim a live
 *   "up" status for providers we cannot synchronously probe without sending a
 *   real message — `configured` is the honest signal.
 */
@Injectable()
export class PlatformIntegrationHealthService {
  constructor(private readonly prisma: PrismaService) {}

  async getHealth(): Promise<IntegrationHealth[]> {
    const now = new Date().toISOString();
    const results: IntegrationHealth[] = [];

    // Supabase / Postgres — real round-trip probe.
    const dbStart = Date.now();
    let dbStatus: IntegrationHealthStatus = 'operational';
    let dbError: string | undefined;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (e) {
      dbStatus = 'down';
      dbError = (e as Error)?.message ?? 'Database unreachable';
    }
    const dbLatency = Date.now() - dbStart;
    if (dbStatus === 'operational' && dbLatency > 1000) {
      dbStatus = 'degraded';
    }
    results.push({
      id: 'supabase',
      name: 'Supabase',
      description: 'Database and authentication',
      category: 'auth',
      status: dbStatus,
      configured: true,
      response_time_ms: dbLatency,
      last_checked_at: now,
      last_error: dbError,
    });

    // Email — Resend (config-presence signal only).
    const emailConfigured = !!process.env.RESEND_API_KEY;
    results.push({
      id: 'resend',
      name: 'Resend',
      description: 'Email delivery',
      category: 'email',
      status: emailConfigured ? 'operational' : 'not_configured',
      configured: emailConfigured,
      response_time_ms: null,
      last_checked_at: now,
      last_error: emailConfigured ? undefined : 'RESEND_API_KEY not set',
    });

    // SMS — Africa's Talking (config-presence signal only).
    const smsConfigured = !!process.env.AFRICASTALKING_API_KEY;
    results.push({
      id: 'africas-talking',
      name: "Africa's Talking",
      description: 'SMS notifications',
      category: 'sms',
      status: smsConfigured ? 'operational' : 'not_configured',
      configured: smsConfigured,
      response_time_ms: null,
      last_checked_at: now,
      last_error: smsConfigured ? undefined : 'AFRICASTALKING_API_KEY not set',
    });

    return results;
  }
}
