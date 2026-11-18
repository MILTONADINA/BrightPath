import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SentryService } from '../common/monitoring/sentry.service';
import {
  reportPermanentFailure,
  type FailedJobInfo,
} from './job-failure-reporter';

interface ReclaimedRow {
  id: string;
  queue: string;
  name: string;
  payload: unknown;
  attempts: number;
  tenant_id: string | null;
  last_error: string | null;
  status: string;
  effect_state: string | null;
}

/**
 * FR-003: bounded, instance-independent recovery of expired leases.
 *
 * A job whose lease expired (database clock) is reclaimed in ONE set-based
 * UPDATE: the lost attempt is counted, the idempotent `effect_id` is kept, a
 * job whose schedule run was cancelled (disable) ends `cancelled` instead of
 * being re-queued, an exhausted job ends `failed` with the per-job alert, and
 * a job that had already passed its pre-send marker (`dispatching`) is never
 * re-run: it is marked `effect_state = 'indeterminate'` for reconciliation.
 *
 * Rows written before the lease columns existed (lease_expires_at IS NULL)
 * are recovered by the previous `locked_at` cutoff during expand/contract.
 */
@Injectable()
export class JobReaperService {
  private readonly logger = new Logger(JobReaperService.name);

  /** Legacy cutoff for unleased rows only (carried over, not a new value). */
  private static readonly LEGACY_STALE_LOCK_MS = 15 * 60 * 1000;
  private static readonly RECLAIM_BATCH = 100;
  private static readonly ORPHAN_ERROR = 'JOB.LEASE.EXPIRED';

  constructor(
    private readonly prisma: PrismaService,
    private readonly sentry: SentryService,
  ) {}

  async reclaimOrphaned(): Promise<number> {
    const legacyCutoff = new Date(
      Date.now() - JobReaperService.LEGACY_STALE_LOCK_MS,
    );
    const reclaimed = await this.prisma.$queryRaw<ReclaimedRow[]>(Prisma.sql`
      WITH expired AS (
        SELECT id FROM public.job_queue
        WHERE status IN ('processing', 'dispatching')
          AND (
            lease_expires_at < now()
            OR (lease_expires_at IS NULL AND status = 'processing' AND locked_at < ${legacyCutoff})
          )
        ORDER BY lease_expires_at ASC NULLS FIRST
        LIMIT ${JobReaperService.RECLAIM_BATCH}
        FOR UPDATE SKIP LOCKED
      )
      UPDATE public.job_queue j
      SET attempts = j.attempts + 1,
          status = CASE
            WHEN j.status = 'dispatching' THEN 'dispatching'
            WHEN EXISTS (
              SELECT 1 FROM public.job_schedule_runs r
              WHERE r.id = j.schedule_run_id AND r.status = 'cancelled'
            ) THEN 'cancelled'
            WHEN j.attempts + 1 >= j.max_attempts THEN 'failed'
            ELSE 'pending'
          END,
          effect_state = CASE
            WHEN j.status = 'dispatching' THEN 'indeterminate'
            ELSE j.effect_state
          END,
          -- SCALE-4: the same branch that answers 'failed' for an exhausted
          -- budget stamps the dead-letter state (job_queue_dead_letter_shape).
          dead_lettered_at = CASE
            WHEN j.status <> 'dispatching'
              AND NOT EXISTS (SELECT 1 FROM public.job_schedule_runs r
                              WHERE r.id = j.schedule_run_id AND r.status = 'cancelled')
              AND j.attempts + 1 >= j.max_attempts THEN now()
            ELSE j.dead_lettered_at
          END,
          dead_letter_reason = CASE
            WHEN j.status <> 'dispatching'
              AND NOT EXISTS (SELECT 1 FROM public.job_schedule_runs r
                              WHERE r.id = j.schedule_run_id AND r.status = 'cancelled')
              AND j.attempts + 1 >= j.max_attempts THEN 'MAX_ATTEMPTS_EXHAUSTED'
            ELSE j.dead_letter_reason
          END,
          effect_id = COALESCE(j.effect_id, gen_random_uuid()),
          last_error = ${JobReaperService.ORPHAN_ERROR},
          lease_token = NULL,
          lease_expires_at = NULL,
          claimed_by = NULL,
          locked_at = NULL,
          run_after = CASE WHEN j.status = 'processing' THEN now() ELSE j.run_after END,
          updated_at = now()
      FROM expired
      WHERE j.id = expired.id
      RETURNING j.id, j.queue, j.name, j.payload, j.attempts, j.tenant_id,
                j.last_error, j.status, j.effect_state
    `);
    if (reclaimed.length > 0) {
      this.logger.warn(
        `metric=job_reclaimed_total count=${reclaimed.length} batch=${JobReaperService.RECLAIM_BATCH}`,
      );
    }
    for (const job of reclaimed) this.alert(job);
    return reclaimed.length;
  }

  /** Per-job alert for exhausted and indeterminate outcomes (ids only). */
  private alert(job: ReclaimedRow): void {
    if (job.status !== 'failed' && job.effect_state !== 'indeterminate') return;
    const info: FailedJobInfo = {
      id: job.id,
      queue: job.queue,
      name: job.name,
      payload: job.payload,
      attempts: job.attempts,
      tenant_id: job.tenant_id,
    };
    const reason =
      job.status === 'failed'
        ? (job.last_error ?? JobReaperService.ORPHAN_ERROR)
        : 'JOB.EFFECT.INDETERMINATE';
    reportPermanentFailure(this.logger, this.sentry, info, reason);
  }
}
