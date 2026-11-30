import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from './queue.constants';
import { QueueJob } from './processors/queue-job.interface';
import { EmailProcessor } from './processors/email.processor';
import { SmsProcessor } from './processors/sms.processor';
import { ReportProcessor } from './processors/report.processor';
import { ImportProcessor } from './processors/import.processor';
import { JobReaperService } from './job-reaper.service';
import { SentryService } from '../common/monitoring/sentry.service';
import { claimLeasedJobs, type LeasedJob } from './job-lease.helper';
import { JOB_OPERATION_POLICIES } from './job-operation-policy';
import { loadDrainPolicy, reportStarvation } from './job-drain-fairness.helper';
import { QueuedIntentAuthorityGate } from './queued-intent-authority.helper';
import { type DrainOutcome, runDrainJob } from './job-drain-run.helper';
import * as owedRevoke from '../auth/provider-session-revoke-owed.helper';
export interface DrainResult {
  processed: number;
  failed: number;
  remaining: number;
  blocked?: number;
  disabled?: boolean;
}

type Outcome = DrainOutcome;

/**
 * Drains durable jobs under compare-and-set leases (US-95.1, FR-002..FR-005,
 * FR-009). Each invocation is bounded by a time budget and a work budget; a
 * versioned `job-drain` schedule policy may cap per-tenant share, disable new
 * claims (in-flight leases then drain or expire) and declare the wait bound.
 */
@Injectable()
export class JobDrainService {
  private readonly logger = new Logger(JobDrainService.name);
  private static readonly CONCURRENCY = 6;

  constructor(
    private readonly prisma: PrismaService,
    private readonly reaper: JobReaperService,
    private readonly emailProcessor: EmailProcessor,
    private readonly smsProcessor: SmsProcessor,
    private readonly reportProcessor: ReportProcessor,
    private readonly importProcessor: ImportProcessor,
    private readonly sentry: SentryService,
    private readonly intentAuthority: QueuedIntentAuthorityGate,
  ) {}

  async drain(
    limit = 50,
    opts?: { budgetMs?: number; concurrency?: number; maxWork?: number },
  ): Promise<DrainResult> {
    const deadline = opts?.budgetMs ? Date.now() + opts.budgetMs : 0;
    const conc = Math.max(1, opts?.concurrency ?? JobDrainService.CONCURRENCY);
    await this.reaper.reclaimOrphaned();

    const policy = await loadDrainPolicy(this.prisma);
    if (policy && !policy.enabled) {
      const remaining = await this.countRemaining();
      this.logger.warn(
        `Drain disabled by policy v${policy.version}; ${remaining} remaining`,
      );
      return { processed: 0, failed: 0, remaining, blocked: 0, disabled: true };
    }
    const maxWork = Math.max(
      1,
      policy?.max_work ?? opts?.maxWork ?? Number.MAX_SAFE_INTEGER,
    );
    const leaseMs = Math.max(
      ...Object.values(JOB_OPERATION_POLICIES).map((p) => p.leaseMs),
    );
    const claimedBy = `drain:${randomUUID()}`;
    const counts = { processed: 0, failed: 0, blocked: 0, total: 0 };

    while (counts.total < maxWork) {
      const claimed = await claimLeasedJobs(this.prisma, {
        limit: Math.min(limit, maxWork - counts.total),
        leaseMs,
        claimedBy,
        tenantSharePercent: policy?.tenant_share_percent ?? undefined,
      });
      if (!claimed.length) break;
      counts.total += claimed.length;
      for (let i = 0; i < claimed.length; i += conc) {
        const outcomes = await Promise.all(
          claimed.slice(i, i + conc).map((j) => this.runJob(j)),
        );
        for (const o of outcomes) {
          if (o === 'done') counts.processed++;
          else if (o === 'failed') counts.failed++;
          else if (o === 'blocked') counts.blocked++;
        }
      }
      if (deadline === 0 || Date.now() >= deadline) break;
    }

    const remaining = await this.countRemaining();
    if (policy)
      await reportStarvation(this.prisma, this.logger, this.sentry, policy);
    if (counts.total > 0) {
      this.logger.log(
        `Drain complete: ${counts.processed} processed, ${counts.failed} failed, ` +
          `${counts.blocked} blocked, ${remaining} remaining`,
      );
    }
    const { processed, failed, blocked } = counts;
    return { processed, failed, remaining, blocked };
  }

  private countRemaining(): Promise<number> {
    return this.prisma.job_queue.count({
      where: { status: 'pending', run_after: { lte: new Date() } },
    });
  }

  private runJob(job: LeasedJob): Promise<Outcome> {
    const { prisma, logger, sentry, intentAuthority } = this;
    const dispatch = (j: LeasedJob) => this.dispatch(j);
    return runDrainJob(
      { prisma, logger, sentry, intentAuthority, dispatch },
      job,
    );
  }

  private async dispatch(job: LeasedJob): Promise<unknown> {
    const shim: QueueJob = { id: job.id, name: job.name, data: job.payload };
    switch (job.queue) {
      case QUEUE_NAMES.EMAIL:
        return this.emailProcessor.process(shim);
      case QUEUE_NAMES.SMS:
        return this.smsProcessor.process(shim);
      case QUEUE_NAMES.REPORT:
        return this.reportProcessor.process(shim);
      case QUEUE_NAMES.IMPORT:
        return this.importProcessor.process(shim);
      case QUEUE_NAMES.PROVIDER_SESSION_REVOKE: // F42 FR-015: owed revoke
        return owedRevoke.runOwedProviderRevoke(
          this.prisma,
          owedRevoke.parseOwedProviderRevoke(job.payload),
        );
      default:
        throw new Error(`Unknown queue: ${job.queue}`);
    }
  }
}
