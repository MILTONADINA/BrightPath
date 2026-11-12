/**
 * BPB-API-REPLAY FR-008 / US-56.3 — retention strictly beyond the configured
 * replay window.
 *
 * Cleanup of intent identities is refused when the window or retention is not
 * admitted, and never removes a row at or before its retain_until, a row whose
 * age does not exceed the configured window, or an unresolved (PENDING /
 * INDETERMINATE) row. Expiry decisions use the database clock. This is the
 * same cross-tenant maintenance class as the existing throttler reaper: it
 * deletes by retention facts only and reads no tenant payload.
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import type { ApiReplayAdmittedConfig } from './api-replay-window.config';

export const API_REPLAY_KEY_PREFIX = 'api-replay:v1:';
const REAP_BATCH = 1000;
const REAP_MAX_BATCHES = 50;

export interface ApiReplayRetentionClient {
  $executeRaw(query: Prisma.Sql): Promise<number>;
}

/** Refuses an operator cleanup whose cutoff is not beyond the window. */
export function assertCleanupCutoff(
  cfg: ApiReplayAdmittedConfig,
  cutoffAgeMs: number,
): void {
  if (cfg.maxReplayWindowMs === undefined || cfg.refusal) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_WINDOW_NOT_CONFIGURED,
      'Cleanup refused: the replay window or retention is not admitted',
    );
  }
  if (!(cutoffAgeMs > cfg.maxReplayWindowMs)) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_WINDOW_NOT_CONFIGURED,
      'Cleanup refused: the cutoff is at or before the replay window',
      { reason: 'RETENTION_FLOOR' },
    );
  }
}

/**
 * Deletes only terminal intent identities past both retain_until and the
 * configured window. Returns the number of rows removed.
 */
export async function reapApiReplayIdentities(
  prisma: ApiReplayRetentionClient,
  cfg: ApiReplayAdmittedConfig,
): Promise<number> {
  assertCleanupCutoff(cfg, cfg.retentionMs ?? 0);
  const windowMs = cfg.maxReplayWindowMs as number;
  let total = 0;
  for (let batch = 0; batch < REAP_MAX_BATCHES; batch += 1) {
    const deleted = await prisma.$executeRaw(Prisma.sql`
      DELETE FROM public.idempotency_keys
      WHERE ctid IN (
        SELECT ctid FROM public.idempotency_keys
        WHERE key LIKE ${API_REPLAY_KEY_PREFIX + '%'}
          AND state IN ('COMPLETED', 'RECONCILED')
          AND retain_until IS NOT NULL
          AND retain_until < now()
          AND created_at < now() - make_interval(secs => ${windowMs / 1000})
        LIMIT ${REAP_BATCH}
        FOR UPDATE SKIP LOCKED
      )
    `);
    total += Number(deleted);
    if (Number(deleted) < REAP_BATCH) break;
  }
  return total;
}
