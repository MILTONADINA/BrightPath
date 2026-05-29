import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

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

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Reset stale 'processing' jobs so they are retried — or fail them outright
   * when their attempts are already exhausted — in one set-based UPDATE.
   * Returns the number of rows reclaimed.
   */
  async reclaimOrphaned(): Promise<number> {
    const cutoff = new Date(Date.now() - JobReaperService.STALE_LOCK_MS);
    const reclaimed = await this.prisma.$executeRaw(Prisma.sql`
      UPDATE public.job_queue
      SET status = CASE WHEN attempts >= max_attempts THEN 'failed' ELSE 'pending' END,
          last_error = COALESCE(last_error, 'orphaned: drain worker died mid-processing'),
          locked_at = NULL,
          run_after = now(),
          updated_at = now()
      WHERE status = 'processing' AND locked_at < ${cutoff}
    `);
    if (reclaimed > 0) {
      this.logger.warn(`Reclaimed ${reclaimed} orphaned job(s)`);
    }
    return reclaimed;
  }
}
