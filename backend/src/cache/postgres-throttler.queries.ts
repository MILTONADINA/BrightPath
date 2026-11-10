import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import { PrismaService } from '../prisma/prisma.service';

export interface RateLimitHitRow {
  count: number;
  blocked_until: Date | string | null;
}

/**
 * Increment one logical limiter atomically. A separate row holds the absolute
 * block expiry, so a fixed-window rollover cannot erase an advertised block.
 */
export function incrementRateLimit(
  prisma: PrismaService,
  input: {
    identifier: string;
    windowStart: number;
    expiresAt: Date;
    limit: number;
    blockMs: number;
  },
): Promise<RateLimitHitRow[]> {
  const { identifier, windowStart, expiresAt, limit, blockMs } = input;
  const blockIdentifier = `${identifier}:blocked`;
  return prisma.$queryRaw<RateLimitHitRow[]>(Prisma.sql`
    WITH limiter_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(hashtextextended(${identifier}, 0))
    ),
    active_block AS MATERIALIZED (
      SELECT rl.expires_at AS blocked_until
      FROM public.rate_limit rl
      CROSS JOIN limiter_lock
      WHERE rl.identifier = ${blockIdentifier}
        AND rl.window_start = 0
        AND rl.expires_at > clock_timestamp()
    ),
    hit AS (
      INSERT INTO public.rate_limit (identifier, window_start, count, expires_at)
      SELECT ${identifier}, ${windowStart}, 1, ${expiresAt}
      FROM limiter_lock
      WHERE NOT EXISTS (SELECT 1 FROM active_block)
      ON CONFLICT (identifier, window_start)
      DO UPDATE SET count = public.rate_limit.count + 1
      RETURNING count
    ),
    new_block AS (
      INSERT INTO public.rate_limit (identifier, window_start, count, expires_at)
      SELECT ${blockIdentifier}, 0, ${limit + 1},
             clock_timestamp() + (${blockMs}::bigint * interval '1 millisecond')
      FROM hit
      WHERE hit.count > ${limit}
      ON CONFLICT (identifier, window_start)
      DO UPDATE SET count = EXCLUDED.count,
                    expires_at = GREATEST(public.rate_limit.expires_at, EXCLUDED.expires_at)
      RETURNING expires_at AS blocked_until
    )
    SELECT
      COALESCE((SELECT count FROM hit), ${limit + 1})::int AS count,
      COALESCE(
        (SELECT blocked_until FROM active_block),
        (SELECT blocked_until FROM new_block)
      ) AS blocked_until
  `);
}

const THROTTLER_TABLES = ['rate_limit', 'idempotency_keys'] as const;
const REAP_BATCH = 5000;
const REAP_MAX_BATCHES_PER_TABLE = 100;
const REAP_TIME_BUDGET_MS = 2000;

async function drainTable(
  prisma: PrismaService,
  table: 'rate_limit' | 'idempotency_keys',
): Promise<void> {
  const started = Date.now();
  // INV-CONC-002: time alone can expire a completed replay value, but it can
  // never prove what happened to a pending/indeterminate effect. Retain every
  // unresolved marker for reconciliation; otherwise the reaper turns an
  // unknown outcome into a clean key that can execute the effect again.
  // BPB-API-REPLAY FR-008: a row carrying retain_until is never reaped at or
  // before it (database clock), whatever its legacy expires_at says.
  const terminalOnly =
    table === 'idempotency_keys'
      ? Prisma.sql`
          AND (
            status_code IS NOT NULL
            OR (
              status_code IS NULL
              AND response IS NOT NULL
              AND NOT (response @> '{"__idempotencyPending":true}'::jsonb)
              AND NOT (response @> '{"__idempotencyIndeterminate":true}'::jsonb)
            )
          )
          AND (retain_until IS NULL OR retain_until < now())
          AND (state IS NULL OR state IN ('COMPLETED', 'RECONCILED'))
        `
      : Prisma.empty;
  for (let batchNo = 0; batchNo < REAP_MAX_BATCHES_PER_TABLE; batchNo += 1) {
    const deleted = await prisma.$executeRaw(
      Prisma.sql`
        DELETE FROM ${Prisma.raw(
          `public.${assertSafeIdentifier(table, 'throttler table', { allowed: THROTTLER_TABLES })}`,
        )}
        WHERE ctid IN (
          SELECT ctid FROM ${Prisma.raw(
            `public.${assertSafeIdentifier(table, 'throttler table', { allowed: THROTTLER_TABLES })}`,
          )}
          WHERE expires_at < now()
          ${terminalOnly}
          LIMIT ${REAP_BATCH}
          FOR UPDATE SKIP LOCKED
        )
      `,
    );
    if (Number(deleted) < REAP_BATCH) return;
    if (Date.now() - started >= REAP_TIME_BUDGET_MS) return;
  }
}

export async function reapExpiredThrottleRows(
  prisma: PrismaService,
  logger: Logger,
): Promise<void> {
  try {
    await drainTable(prisma, 'rate_limit');
    await drainTable(prisma, 'idempotency_keys');
  } catch {
    logger.warn('Expired throttle-row reap failed');
  }
}
