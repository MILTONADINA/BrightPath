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
import { reportPermanentFailure } from './job-failure-reporter';
import { deadLetterData, retryBudgetExhausted } from './job-dead-letter.helper';
import { persistJobCompletion } from './job-completion';
import {
  dispatchExternalDeliveryOnce,
  isExternalDelivery,
} from './job-external-effect.helper';
import {
  claimLeasedJobs,
  fencedJobUpdate,
  JobLeaseLostError,
  RELEASED_LEASE,
  type LeasedJob,
} from './job-lease.helper';
import { recheckGateOrBlock } from './job-gate.helper';
import {
  JOB_OPERATION_POLICIES,
  nextAttemptAt,
  operationPolicyFor,
} from './job-operation-policy';
import { loadDrainPolicy, reportStarvation } from './job-drain-fairness.helper';
import { admitTenantJob } from '../domain-persistence/tenant-archive-admission.helper';
import { QueuedIntentAuthorityGate } from './queued-intent-authority.helper';
import { refuseUnmodelledExecution } from '../release-authority/release-authority-execution-boundary.helper';
export interface DrainResult {
  processed: number;
  failed: number;
  remaining: number;
  blocked?: number;
  disabled?: boolean;
}

type Outcome = 'done' | 'failed' | 'retry' | 'blocked' | 'lost';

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
      this.logger.warn(`Drain disabled by policy v${policy.version}; ${remaining} remaining`);
      return { processed: 0, failed: 0, remaining, blocked: 0, disabled: true };
    }
    const maxWork = Math.max(1, policy?.max_work ?? opts?.maxWork ?? Number.MAX_SAFE_INTEGER);
    const leaseMs = Math.max(...Object.values(JOB_OPERATION_POLICIES).map((p) => p.leaseMs));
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
    if (policy) await reportStarvation(this.prisma, this.logger, this.sentry, policy);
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

  private async runJob(job: LeasedJob): Promise<Outcome> {
    await refuseUnmodelledExecution(JobDrainService.prototype.runJob, job);
    try {
      await admitTenantJob(this.prisma, job); // FR-011: archived tenant => no new job effect
      const gate = await recheckGateOrBlock(this.prisma, job);
      if (!gate.open) return 'blocked';
      if ((await this.intentAuthority.admit(job)) !== 'execute') return 'failed'; // FR-003 (system jobs pass)
      if (isExternalDelivery(job)) {
        return await dispatchExternalDeliveryOnce(
          this.prisma,
          job,
          () => this.dispatch(job),
          (stage) => {
            const message = `External ${job.queue} job ${job.id} has an uncertain ${stage} outcome; reconcile by effect id`;
            this.logger.error(message);
            reportPermanentFailure(this.logger, this.sentry, job, message);
          },
        );
      }
      const result = await this.dispatch(job);
      await persistJobCompletion(this.prisma, job, result);
      return 'done';
    } catch (error) {
      if (error instanceof JobLeaseLostError) return 'lost';
      const message = error instanceof Error ? error.message : String(error);
      try {
        return (await this.handleFailure(job, message)) ? 'failed' : 'retry';
      } catch (inner) {
        if (inner instanceof JobLeaseLostError) return 'lost';
        throw inner;
      }
    }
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
      default:
        throw new Error(`Unknown queue: ${job.queue}`);
    }
  }

  /** Lease-fenced failure: retry with declared backoff; true when permanently failed. */
  private async handleFailure(job: LeasedJob, error: string): Promise<boolean> {
    const policy = operationPolicyFor(job.queue);
    const attempts = job.attempts + 1;
    const max = Math.min(job.max_attempts, policy?.maxAttempts ?? job.max_attempts);
    if (policy && attempts < max) {
      await fencedJobUpdate(this.prisma, job, {
        status: 'pending',
        attempts,
        run_after: nextAttemptAt(policy, attempts, new Date()),
        last_error: error,
        ...RELEASED_LEASE,
      });
      this.logger.warn(`Job ${job.id} (${job.queue}) failed, retry ${attempts}/${max}`);
      return false;
    }
    await fencedJobUpdate(this.prisma, job, {
      ...(retryBudgetExhausted(attempts, max, !!policy) ? deadLetterData('MAX_ATTEMPTS_EXHAUSTED') : { status: 'failed' }),
      attempts, last_error: error, ...RELEASED_LEASE,
    });
    reportPermanentFailure(this.logger, this.sentry, { ...job, attempts }, error);
    return true;
  }
}
