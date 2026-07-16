import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SentryService } from '../common/monitoring/sentry.service';
import {
  reportPermanentFailure,
  type FailedJobInfo,
} from './job-failure-reporter';

/**
 * Self-healing recovery for the durable job queue. A job left in 'processing'
 * longer than STALE_LOCK_MS belongs to a drain worker that died mid-job (e.g. a
 * Vercel function killed at its maxDuration). The threshold is far larger than
 * the 300s function ceiling, so a genuinely in-flight job is never reclaimed
 * out from under a live worker.
 */
@Injectable()
export class JobReaperService {
  private readonly logger = new Logger(JobReaperService.name);

  private static readonly STALE_LOCK_MS = 15 * 60 * 1000;

  private static readonly ORPHAN_ERROR =
    'orphaned: drain worker died mid-processing';

  constructor(
    private readonly prisma: PrismaService,
    private readonly sentry: SentryService,
  ) {}

  /**
   * Reset stale 'processing' jobs so they are retried — or fail them outright
   * when their attempts are already exhausted — in one set-based UPDATE.
   * Returns the number of rows reclaimed.
   */
  async reclaimOrphaned(): Promise<number> {
    const cutoff = new Date(Date.now() - JobReaperService.STALE_LOCK_MS);
    // UPDATE ... RETURNING is atomic (no SELECT-then-UPDATE race): it both
    // reclaims and hands back each affected row with its post-update status.
    const reclaimed = await this.prisma.$queryRaw<
      Array<{
        id: string;
        queue: string;
        name: string;
        payload: unknown;
        attempts: number;
        tenant_id: string | null;
        last_error: string | null;
        status: string;
      }>
    >(Prisma.sql`
      UPDATE public.job_queue
      SET status = CASE WHEN attempts >= max_attempts THEN 'failed' ELSE 'pending' END,
          last_error = COALESCE(last_error, ${JobReaperService.ORPHAN_ERROR}),
          locked_at = NULL,
          run_after = now(),
          updated_at = now()
      WHERE status = 'processing' AND locked_at < ${cutoff}
      RETURNING id, queue, name, payload, attempts, tenant_id, last_error, status
    `);
    if (reclaimed.length > 0) {
      this.logger.warn(`Reclaimed ${reclaimed.length} orphaned job(s)`);
    }
    // A job whose worker died on its FINAL attempt is permanently failed here;
    // raise the same Sentry alert + structured ERROR log the inline drain-failure
    // path fires, so a reaper-terminated import/report/receipt never vanishes
    // silently (the aggregate warn above carries no per-job context).
    for (const job of reclaimed) {
      if (job.status !== 'failed') continue;
      const info: FailedJobInfo = {
        id: job.id,
        queue: job.queue,
        name: job.name,
        payload: job.payload,
        attempts: job.attempts,
        tenant_id: job.tenant_id,
      };
      reportPermanentFailure(
        this.logger,
        this.sentry,
        info,
        job.last_error ?? JobReaperService.ORPHAN_ERROR,
      );
    }
    return reclaimed.length;
  }
}
