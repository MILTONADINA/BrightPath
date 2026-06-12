import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from './queue.constants';
import { QueueJob } from './processors/queue-job.interface';
import { EmailProcessor } from './processors/email.processor';
import { SmsProcessor } from './processors/sms.processor';
import { ReportProcessor } from './processors/report.processor';
import { ImportProcessor } from './processors/import.processor';
import { JobReaperService } from './job-reaper.service';
import { SentryService } from '../common/monitoring/sentry.service';
import { reportPermanentFailure } from './job-failure-reporter';
import { nextRunAfter } from './job-backoff';

/** A claimed job_queue row (subset of columns the drain needs). */
interface ClaimedJob {
  id: string;
  queue: string;
  name: string;
  payload: unknown;
  attempts: number;
  max_attempts: number;
  tenant_id: string | null;
}

/** Outcome summary returned by drain(). */
export interface DrainResult {
  processed: number;
  failed: number;
  remaining: number;
}

/**
 * Drains the durable `job_queue` table. Claims pending+due rows with
 * `FOR UPDATE SKIP LOCKED` (so concurrent drains never collide), dispatches
 * each to the matching processor's existing business logic, then marks the
 * row completed, or reschedules with backoff / fails it on error.
 */
@Injectable()
export class JobDrainService {
  private readonly logger = new Logger(JobDrainService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly reaper: JobReaperService,
    private readonly emailProcessor: EmailProcessor,
    private readonly smsProcessor: SmsProcessor,
    private readonly reportProcessor: ReportProcessor,
    private readonly importProcessor: ImportProcessor,
    private readonly sentry: SentryService,
  ) {}

  private static readonly CONCURRENCY = 6;

  /**
   * With `budgetMs > 0`, loops claim→process (bounded-parallel batches) until
   * the queue is empty or the budget elapses; one cron invocation clears the
   * whole backlog. A bare number = single batch (back-compat).
   */
  async drain(
    limit = 50,
    opts?: { budgetMs?: number; concurrency?: number },
  ): Promise<DrainResult> {
    const deadline = opts?.budgetMs ? Date.now() + opts.budgetMs : 0;
    const conc = Math.max(1, opts?.concurrency ?? JobDrainService.CONCURRENCY);
    await this.reaper.reclaimOrphaned();

    let processed = 0;
    let failed = 0;
    let total = 0;
    for (;;) {
      const claimed = await this.claim(limit);
      if (!claimed.length) break;
      total += claimed.length;
      for (let i = 0; i < claimed.length; i += conc) {
        const outcomes = await Promise.all(
          claimed.slice(i, i + conc).map((j) => this.runJob(j)),
        );
        for (const o of outcomes) {
          if (o === 'done') processed++;
          else if (o === 'failed') failed++;
        }
      }
      if (deadline === 0 || Date.now() >= deadline) break;
    }

    const remaining = await this.prisma.job_queue.count({
      where: { status: 'pending', run_after: { lte: new Date() } },
    });
    if (total > 0) {
      const msg = `${processed} processed, ${failed} failed, ${remaining} remaining`;
      this.logger.log(`Drain complete: ${msg}`);
    }
    return { processed, failed, remaining };
  }

  /** Run one claimed job; never throws (failure is recorded on the row). */
  private async runJob(job: ClaimedJob): Promise<'done' | 'failed' | 'retry'> {
    try {
      await this.dispatch(job);
      await this.markCompleted(job.id);
      return 'done';
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return (await this.handleFailure(job, message)) ? 'failed' : 'retry';
    }
  }

  /**
   * Atomically claim up to `limit` due jobs: select with FOR UPDATE SKIP LOCKED
   * then flip them to 'processing' (attempts+1, locked_at=now) in one tx.
   */
  private async claim(limit: number): Promise<ClaimedJob[]> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<ClaimedJob[]>(Prisma.sql`
        SELECT id, queue, name, payload, attempts, max_attempts, tenant_id
        FROM public.job_queue
        WHERE status = 'pending' AND run_after <= now()
        ORDER BY run_after ASC
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      `);
      if (rows.length === 0) return [];

      const ids = rows.map((r) => r.id);
      await tx.$executeRaw(Prisma.sql`
        UPDATE public.job_queue
        SET status = 'processing',
            attempts = attempts + 1,
            locked_at = now(),
            updated_at = now()
        WHERE id IN (${Prisma.join(ids)})
      `);

      // Reflect the incremented attempt count for backoff math downstream.
      return rows.map((r) => ({ ...r, attempts: r.attempts + 1 }));
    });
  }

  /** Route a claimed job to the right processor via a BullMQ-Job-like shim. */
  private async dispatch(job: ClaimedJob): Promise<void> {
    const shim: QueueJob = { id: job.id, name: job.name, data: job.payload };
    switch (job.queue) {
      case QUEUE_NAMES.EMAIL:
        await this.emailProcessor.process(shim);
        return;
      case QUEUE_NAMES.SMS:
        await this.smsProcessor.process(shim);
        return;
      case QUEUE_NAMES.REPORT:
        await this.reportProcessor.process(shim);
        return;
      case QUEUE_NAMES.IMPORT:
        await this.importProcessor.process(shim);
        return;
      default:
        throw new Error(`Unknown queue: ${job.queue}`);
    }
  }

  private async markCompleted(id: string): Promise<void> {
    await this.prisma.job_queue.update({
      where: { id },
      data: { status: 'completed', updated_at: new Date() },
    });
  }

  /**
   * Reschedule (pending + backoff) if attempts remain, else mark failed.
   * Returns true when the job is permanently failed.
   */
  private async handleFailure(
    job: ClaimedJob,
    error: string,
  ): Promise<boolean> {
    if (job.attempts < job.max_attempts) {
      await this.prisma.job_queue.update({
        where: { id: job.id },
        data: {
          status: 'pending',
          run_after: nextRunAfter(job.queue, job.attempts),
          last_error: error,
          locked_at: null,
          updated_at: new Date(),
        },
      });
      this.logger.warn(
        `Job ${job.id} (${job.queue}) failed, retry ${job.attempts}/${job.max_attempts}: ${error}`,
      );
      return false;
    }

    await this.prisma.job_queue.update({
      where: { id: job.id },
      data: { status: 'failed', last_error: error, updated_at: new Date() },
    });
    reportPermanentFailure(this.logger, this.sentry, job, error);
    return true;
  }
}
