import { Injectable, Logger } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// @nestjs/throttler exports ThrottlerStorageRecord only from a dist subpath;
// declare the structural shape locally (implements ThrottlerStorage checks it).
type ThrottlerStorageRecord = {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
};

/**
 * PostgresThrottlerStorage — a distributed ThrottlerStorage backed by the
 * Postgres `rate_limit` table, so the global ThrottlerGuard enforces limits
 * CONSISTENTLY across all serverless instances (the default in-memory storage
 * keeps a per-instance counter that resets on cold start and never aggregates
 * across the N warm Vercel instances, making the configured limits effectively
 * N× higher and meaningless).
 *
 * Stack note: BrightPath runs on Supabase + Vercel (no Redis), so the counter
 * lives in the same Postgres the app already uses — reusing the atomic
 * INSERT .. ON CONFLICT DO UPDATE pattern proven in {@link RateLimitService}.
 * Fixed-window per (key, ttl-bucket); rows auto-expire and are reaped.
 *
 * At very high request rates this writes one row per request — acceptable for a
 * school-SaaS workload, and for true edge-scale the Vercel Pro Firewall should
 * front coarse IP rate-limiting at the edge (no DB write), leaving this for the
 * app-layer per-route/per-identifier limits.
 *
 * Error policy is per-bucket. Most buckets fail OPEN so a limiter hiccup can't
 * take down bulk read traffic. Security-sensitive buckets (SENSITIVE_THROTTLERS
 * — the strict `short` burst limiter that fronts auth/OTP/login, plus an `auth`
 * bucket reserved for it) fail CLOSED, so a DB error cannot silently disable
 * brute-force protection. The downside (a transient rate_limit-table error
 * returns 429) is bounded: that table lives in the same Postgres the app reads
 * users/roles from, so a storage error already means auth is degraded anyway.
 */
@Injectable()
export class PostgresThrottlerStorage implements ThrottlerStorage {
  private readonly logger = new Logger(PostgresThrottlerStorage.name);

  // Buckets that fail CLOSED on a storage error (override via env, comma-sep).
  private readonly sensitiveThrottlers = new Set(
    (process.env.THROTTLE_FAIL_CLOSED ?? 'short,auth')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

  constructor(private readonly prisma: PrismaService) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    // @nestjs/throttler passes ttl/blockDuration in MILLISECONDS.
    const ttlSec = Math.max(1, Math.ceil(ttl / 1000));
    const now = Date.now();
    const nowSec = Math.floor(now / 1000);
    const windowStart = Math.floor(nowSec / ttlSec);
    const windowEndsAtMs = (windowStart * ttlSec + ttlSec) * 1000;
    const blockMs = blockDuration > 0 ? blockDuration : ttl;
    // Keep the row until the window AND any block window have both elapsed.
    const expiresAt = new Date(windowEndsAtMs + blockMs);
    const identifier = `thr:${throttlerName}:${key}`;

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
      const totalHits = Number(rows[0]?.count ?? 1);
      const timeToExpire = Math.max(
        0,
        Math.ceil((windowEndsAtMs - now) / 1000),
      );
      const isBlocked = totalHits > limit;
      const timeToBlockExpire = isBlocked
        ? Math.max(timeToExpire, Math.ceil(blockMs / 1000))
        : 0;
      return { totalHits, timeToExpire, isBlocked, timeToBlockExpire };
    } catch (error) {
      const failClosed = this.sensitiveThrottlers.has(throttlerName);
      this.logger.warn(
        `Postgres throttler increment failed (fail-${failClosed ? 'closed' : 'open'} for '${throttlerName}'): ${String(error)}`,
      );
      if (failClosed) {
        // Block: report the request as over-limit so the guard returns 429.
        return {
          totalHits: limit + 1,
          timeToExpire: ttlSec,
          isBlocked: true,
          timeToBlockExpire: Math.ceil(blockMs / 1000),
        };
      }
      return {
        totalHits: 0,
        timeToExpire: ttlSec,
        isBlocked: false,
        timeToBlockExpire: 0,
      };
    }
  }
}
