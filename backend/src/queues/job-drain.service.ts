import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import {
  SCHOOL_STANDING,
  type SchoolStanding,
} from '../school-standing/school-standing.service';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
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
import { runOwedProviderRevoke } from '../auth/provider-session-revoke-owed.helper';
import type { AdmittedJob } from './job-payload.helper';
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
    @Optional()
    @Inject(SCHOOL_STANDING)
    private readonly standing?: SchoolStanding,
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
    const maxWork = Math.min(
      1000,
      Math.max(1, policy?.max_work ?? 1000),
      Math.max(1, opts?.maxWork ?? 1000),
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
    const { prisma, logger, sentry, intentAuthority, standing } = this;
    const dispatch = (j: LeasedJob, a: AdmittedJob) => this.dispatch(j, a);
    return runDrainJob(
      { prisma, logger, sentry, intentAuthority, standing, dispatch },
      job,
    );
  }

  /** Only an INV-SEC-113-admitted payload reaches a processor (scope from the row). */
  private dispatch(job: LeasedJob, admitted: AdmittedJob): Promise<unknown> {
    if (admitted.kind === 'system')
      // F42 FR-015: owed revoke
      return runOwedProviderRevoke(this.prisma, admitted.revoke);
    const processor = {
      email: this.emailProcessor,
      sms: this.smsProcessor,
      report: this.reportProcessor,
      import: this.importProcessor,
    }[admitted.queue];
    const shim: QueueJob = { id: job.id, name: job.name, data: admitted.data };
    return processor.process(shim);
  }
}
