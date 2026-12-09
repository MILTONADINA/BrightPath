import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  API_REPLAY_KEY_PREFIX,
  reapApiReplayIdentities,
} from '../common/api-replay/api-replay-retention.helper';
import {
  API_REPLAY_WINDOW_FLOOR_MS,
  loadApiReplayConfig,
} from '../common/api-replay/api-replay-window.config';
import {
  horizonFromConfig,
  type IdempotencyHorizon,
} from '../common/interceptors/idempotency-window.helper';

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

/** Gives one hit back to its window; the count never goes below zero. */
export async function releaseRateLimit(
  prisma: PrismaService,
  identifier: string,
  windowStart: number,
): Promise<void> {
  await prisma.$executeRaw(Prisma.sql`
    UPDATE public.rate_limit
    SET count = GREATEST(count - 1, 0)
    WHERE identifier = ${identifier} AND window_start = ${windowStart}
  `);
}

const THROTTLER_TABLES = ['rate_limit', 'idempotency_keys'] as const;
type ThrottlerTable = (typeof THROTTLER_TABLES)[number];
const REAP_BATCH = 5000;
const REAP_MAX_BATCHES_PER_TABLE = 100;
const REAP_TIME_BUDGET_MS = 2000;

/** Closed-list identifier for one reaped table (INV-SEC-033). */
function tableSql(table: ThrottlerTable): Prisma.Sql {
  return Prisma.raw(
    `public.${assertSafeIdentifier(table, 'throttler table', { allowed: THROTTLER_TABLES })}`,
  );
}

/**
 * BPB-API-REPLAY FR-008: the shared-interceptor and legacy writer rows of
 * idempotency_keys. Intent-primitive identities (api-replay:v1:) are reaped
 * only by reapApiReplayIdentities. A row with retain_until is never deleted at
 * or before it; a row without one (written before retain_until existed) is
 * deleted only once its last use (expires_at minus the O-56-1 floor horizon)
 * plus the admitted window has passed, and never while it is younger than the
 * window. Expiry decisions use the database clock.
 */
function idempotencyRetentionSql(horizon: IdempotencyHorizon): Prisma.Sql {
  const beyondFloorMs = Math.max(
    0,
    horizon.windowMs - API_REPLAY_WINDOW_FLOOR_MS,
  );
  return Prisma.sql`
    AND key NOT LIKE ${API_REPLAY_KEY_PREFIX + '%'}
    AND (
      status_code IS NOT NULL
      OR (
        status_code IS NULL
        AND response IS NOT NULL
        AND NOT (response @> '{"__idempotencyPending":true}'::jsonb)
        AND NOT (response @> '{"__idempotencyIndeterminate":true}'::jsonb)
      )
    )
    AND (state IS NULL OR state IN ('COMPLETED', 'RECONCILED'))
    AND (
      (retain_until IS NOT NULL AND retain_until < now())
      OR (
        retain_until IS NULL
        AND expires_at < now() - (${beyondFloorMs}::bigint * interval '1 millisecond')
        AND created_at < now() - (${horizon.windowMs}::bigint * interval '1 millisecond')
      )
    )
  `;
}

async function drainTable(
  prisma: PrismaService,
  table: Prisma.Sql,
  extraPredicate: Prisma.Sql,
): Promise<void> {
  const started = Date.now();
  for (let batchNo = 0; batchNo < REAP_MAX_BATCHES_PER_TABLE; batchNo += 1) {
    const deleted = await prisma.$executeRaw(
      Prisma.sql`
        DELETE FROM ${table}
        WHERE ctid IN (
          SELECT ctid FROM ${table}
          WHERE expires_at < now()
          ${extraPredicate}
          LIMIT ${REAP_BATCH}
          FOR UPDATE SKIP LOCKED
        )
      `,
    );
    if (Number(deleted) < REAP_BATCH) return;
    if (Date.now() - started >= REAP_TIME_BUDGET_MS) return;
  }
}

/**
 * Best-effort sweep of rate_limit and idempotency_keys.
 *
 * INV-CONC-002: time alone can expire a completed replay value, but it can
 * never prove what happened to a pending/indeterminate effect; every
 * unresolved marker is retained for reconciliation.
 *
 * BPB-API-REPLAY FR-008 / US-56.3: idempotency cleanup is measured against the
 * NAMED admitted replay configuration (loadApiReplayConfig, pure over `env`;
 * api-replay.module.ts is not involved). When it is not admitted, cleanup of
 * idempotency_keys is refused entirely (rows are retained, never reopened);
 * otherwise reapApiReplayIdentities refuses a cutoff at or before the window
 * and deletes only intent identities past their boundary.
 */
export async function reapExpiredThrottleRows(
  prisma: PrismaService,
  logger: Logger,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<void> {
  try {
    // Consult the closed-list guard for every table before any DELETE.
    const rateLimit = tableSql('rate_limit');
    const idempotencyKeys = tableSql('idempotency_keys');
    await drainTable(prisma, rateLimit, Prisma.empty);
    const cfg = loadApiReplayConfig(env);
    let horizon: IdempotencyHorizon;
    try {
      horizon = horizonFromConfig(cfg);
    } catch {
      logger.warn('Idempotency cleanup refused: replay window not admitted');
      return;
    }
    await drainTable(prisma, idempotencyKeys, idempotencyRetentionSql(horizon));
    await reapApiReplayIdentities(prisma, cfg);
  } catch {
    logger.warn('Expired throttle-row reap failed');
  }
}
