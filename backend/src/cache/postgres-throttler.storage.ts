import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';
import {
  incrementRateLimit,
  reapExpiredThrottleRows,
} from './postgres-throttler.queries';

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
 * A counter-table fault is structurally distinct from both an allowed request
 * and a genuine exhausted quota: the storage throws a stable 503 rather than
 * inventing zero hits or an over-limit counter.
 */
@Injectable()
export class PostgresThrottlerStorage implements ThrottlerStorage {
  private readonly logger = new Logger(PostgresThrottlerStorage.name);

  // Reap expired rows at most once per instance per interval (best-effort).
  private static readonly REAP_INTERVAL_MS = 10 * 60 * 1000;
  private lastReapAt = 0;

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

    this.maybeReap(now);

    try {
      const rows = await incrementRateLimit(this.prisma, {
        identifier,
        windowStart,
        expiresAt,
        limit,
        blockMs,
      });
      const totalHits = Number(rows[0]?.count ?? 1);
      const timeToExpire = Math.max(
        0,
        Math.ceil((windowEndsAtMs - now) / 1000),
      );
      const blockedUntil = rows[0]?.blocked_until
        ? new Date(rows[0].blocked_until).getTime()
        : null;
      const isBlocked = blockedUntil !== null && blockedUntil > now;
      const timeToBlockExpire = isBlocked
        ? Math.max(1, Math.ceil((blockedUntil - now) / 1000))
        : 0;
      return { totalHits, timeToExpire, isBlocked, timeToBlockExpire };
    } catch {
      // INV-TRUTH-001: neither a zero-hit allow nor a synthetic over-limit 429
      // is the observed state. Both hide the storage outage as genuine quota
      // data. Emit one fixed diagnostic (never raw DB text/key material) and
      // let the guard surface a distinct, retryable 503.
      this.logger.warn('Postgres throttler storage unavailable');
      throw new ServiceUnavailableException({
        code: 'THROTTLE_STORAGE_UNAVAILABLE',
        message: 'Request limits could not be verified. Please try again.',
      });
    }
  }

  /**
   * Best-effort reaper for the two expiring tables this app writes on the hot
   * path — `rate_limit` (here and in {@link RateLimitService}) and
   * `idempotency_keys` (IdempotencyInterceptor / FinanceIdempotencyService).
   * Neither writer ever deletes and this stack has no Redis TTL, so without a
   * sweep both tables grow forever: the ON CONFLICT upsert that fronts EVERY
   * request degrades, and once the disk fills the fail-CLOSED buckets lock all
   * auth traffic out with 429s. The `expires_at` columns (already populated by
   * every writer, already indexed) become load-bearing instead of decorative.
   *
   * Runs off the response path — the caller does not await it — and never
   * surfaces an error: a failed sweep must not affect the request that
   * happened to trigger it.
   *
   * BPB-API-REPLAY FR-008: idempotency_keys cleanup (shared-interceptor rows
   * and api-replay intent identities) is measured against the named admitted
   * replay configuration read from the process environment; it is refused
   * when that configuration is not admitted and never deletes a row at or
   * before its window/retain_until boundary.
   */
  private maybeReap(now: number): void {
    if (now - this.lastReapAt < PostgresThrottlerStorage.REAP_INTERVAL_MS) {
      return;
    }
    // Claim the slot BEFORE awaiting so concurrent requests on this instance
    // don't each start a sweep.
    this.lastReapAt = now;
    void this.reapExpired();
  }

  private async reapExpired(): Promise<void> {
    await reapExpiredThrottleRows(this.prisma, this.logger);
  }
}
