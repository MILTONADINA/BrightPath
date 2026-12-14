import { Inject, Injectable, type ExecutionContext } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

import { configuredCronSecret } from '../common/cron-authentication-health.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import {
  assertScheduledAdmission,
  scheduledOperationDisabled,
  scheduledRequestAdmitted,
} from './scheduled-control-plane-admission.helper';
import {
  withinScheduledRun,
  type ScheduledRunProgress,
} from './scheduled-run-context.helper';
import type { ScheduledControlPlaneJob } from './scheduled-control-plane.catalogue';
import {
  scheduledOutcomeCounters,
  scheduledRunFact,
  scheduledRunIdentity,
  type ScheduledRunResult,
} from './scheduled-run-receipt.helper';
import { isPlainObject } from './release-authority-canonical.helper';

/** Existing append-only control-plane facts are the run ledger, not a new signed artifact. */
@Injectable()
export class ScheduledControlPlaneService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(RELEASE_AUTHORITY_BOOT)
    private readonly boot: ReleaseAuthorityBootSource,
    private readonly disableState: ReleaseDisableStateService,
  ) {}

  async run(
    job: ScheduledControlPlaneJob,
    work: () => Promise<unknown>,
    context?: ExecutionContext,
  ): Promise<ScheduledRunResult> {
    const target = assertScheduledAdmission(this.boot, job);
    // The CLI's protected local process holds the installed scheduler credential;
    // HTTP must carry the exact handler's CronSecretGuard attestation as well.
    if (context ? !scheduledRequestAdmitted(context) : !configuredCronSecret())
      return scheduledOperationDisabled();
    await this.assertEmergencyEnabled();
    const claimed = await this.prisma.$transaction(async (tx) => {
      const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT now() AS now`;
      if (!clock || !(clock.now instanceof Date))
        throw new Error('SCHEDULER_CLOCK_UNAVAILABLE');
      const identity = scheduledRunIdentity(target, job, clock.now);
      const { id, terminalId, slot } = identity;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}, 0))`;
      const terminal = await tx.control_plane_audit_facts.findUnique({
        where: { id: terminalId },
        select: { outcome_code: true, details: true },
      });
      const previous =
        terminal ??
        (await tx.control_plane_audit_facts.findUnique({
          where: { id },
          select: { outcome_code: true, details: true },
        }));
      if (previous) {
        return {
          ...identity,
          replay:
            previous.outcome_code === 'STARTED'
              ? 'INDETERMINATE'
              : previous.outcome_code,
          counters: scheduledOutcomeCounters(previous.details),
        };
      }
      const fact = scheduledRunFact(job, id, 'STARTED', id);
      await tx.control_plane_audit_facts.create({
        data: {
          ...fact,
          details: { ...fact.details, slot, target_key: target },
        },
        select: { id: true },
      });
      return { ...identity, replay: null, counters: {} };
    });
    if (claimed.replay !== null) {
      await this.audit(job, claimed.id, 'REPLAY', target);
      return {
        ok: claimed.replay === 'SUCCEEDED',
        replayed: true,
        outcome: claimed.replay,
        receipt_id: claimed.id,
        counters: claimed.counters,
      };
    }
    try {
      // Admission is checked again after durable claim and before any effect.
      assertScheduledAdmission(this.boot, job);
      await this.assertEmergencyEnabled();
      const progress: ScheduledRunProgress = {};
      if (job.name === 'subscription-lifecycle') {
        const last = await this.prisma.control_plane_audit_facts.findFirst({
          where: {
            action: 'scheduler.run',
            resource_type: 'scheduled_control_plane_run',
            outcome_code: { in: ['SUCCEEDED', 'INDETERMINATE'] },
            AND: [
              { details: { path: ['operation'], equals: job.operation } },
              { details: { path: ['target_key'], equals: target } },
            ],
          },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          select: { details: true },
        });
        if (last && isPlainObject(last.details)) {
          const cursor = last.details.dunning_cursor;
          if (typeof cursor === 'string') progress.dunning_cursor = cursor;
        }
      }
      const result = await withinScheduledRun(job, work, progress);
      const outcome =
        progress.indeterminate === true
          ? 'INDETERMINATE'
          : isPlainObject(result) && result.skipped === 'schema_pending'
            ? 'SCHEMA_PENDING'
            : 'SUCCEEDED';
      await this.audit(
        job,
        claimed.id,
        outcome,
        target,
        claimed.terminalId,
        result,
        progress,
      );
      return {
        ok: outcome === 'SUCCEEDED',
        receipt_id: claimed.id,
        outcome,
        counters: scheduledOutcomeCounters(result),
      };
    } catch (error) {
      // STARTED is durable before work. Even an outcome-write failure or process
      // crash cannot cause this run identity to repeat an uncertain effect.
      await this.audit(job, claimed.id, 'FAILED', target, claimed.terminalId);
      throw error;
    }
  }

  /** Reuse HTTP's uncached, fail-closed decision; signed admission cannot lift it. */
  private async assertEmergencyEnabled(): Promise<void> {
    if (await this.disableState.isDisabledFresh())
      throw new DomainException(
        ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
        'This operation is temporarily disabled.',
      );
  }

  private async audit(
    job: ScheduledControlPlaneJob,
    id: string,
    outcome: string,
    target: string,
    factId?: string,
    result?: unknown,
    progress?: ScheduledRunProgress,
  ): Promise<void> {
    const fact = scheduledRunFact(job, id, outcome, factId);
    await this.prisma.control_plane_audit_facts.create({
      data: {
        ...fact,
        details: {
          ...fact.details,
          target_key: target,
          ...scheduledOutcomeCounters(result),
          ...(job.name === 'subscription-lifecycle' &&
          progress?.dunning_cursor !== undefined
            ? { dunning_cursor: progress.dunning_cursor }
            : {}),
        },
      },
      select: { id: true },
    });
  }
}
