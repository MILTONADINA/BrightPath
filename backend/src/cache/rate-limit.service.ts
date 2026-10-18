import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface RateLimitResult {
  allowed: boolean;
  current: number;
  remaining: number;
}

/**
 * RateLimitService — Postgres-native fixed-window rate limiter (Render→Vercel
 * Phase 3). Uses an atomic Postgres counter so limits are enforced consistently
 * across serverless instances with no external cache dependency.
 *
 * Window bucketing: window_start = floor(nowEpochSec / windowSeconds). All
 * requests landing in the same bucket share one counter row, incremented via
 * an atomic INSERT ... ON CONFLICT DO UPDATE. Rows carry expires_at = now +
 * 2 * windowSeconds so a background reaper can prune stale buckets; reads never
 * rely on the row being gone, only on a fresh window_start.
 */
@Injectable()
export class RateLimitService {
  private readonly logger = new Logger(RateLimitService.name);

  constructor(private readonly prisma: PrismaService) {}

  async check(
    identifier: string,
    maxRequests: number,
    windowSeconds: number,
  ): Promise<RateLimitResult> {
    const nowSec = Math.floor(Date.now() / 1000);
    const windowStart = Math.floor(nowSec / windowSeconds);
    const expiresAt = new Date((nowSec + windowSeconds * 2) * 1000);

    try {
      const rows = await this.prisma.$queryRaw<Array<{ count: number }>>(
        Prisma.sql`
          INSERT INTO public.rate_limit (identifier, window_start, count, expires_at)
          VALUES (${identifier}, ${windowStart}, 1, ${expiresAt})
          ON CONFLICT (identifier, window_start)
          DO UPDATE SET count = public.rate_limit.count + 1
          RETURNING count
        `,
      );

      const current = Number(rows[0]?.count ?? 1);
      return {
        allowed: current <= maxRequests,
        current,
        remaining: Math.max(0, maxRequests - current),
      };
    } catch {
      // INV-TRUTH-001: storage failure is not an unused quota. Returning
      // allowed:true/current:0 fabricated a healthy counter and disabled OTP
      // protection. Keep the operator diagnostic fixed (the raw Postgres error
      // and identifier may contain PII), and make the error structurally
      // distinct from both an allowed and an exhausted limit.
      this.logger.warn('Rate-limit storage unavailable; request rejected');
      throw new ServiceUnavailableException({
        code: 'RATE_LIMIT_STORAGE_UNAVAILABLE',
        message: 'Request limits could not be verified. Please try again.',
      });
    }
  }
}
