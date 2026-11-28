import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SentryService } from '../common/monitoring/sentry.service';
import { reportPermanentFailure } from './job-failure-reporter';
import { persistJobCompletion } from './job-completion';
import {
  dispatchExternalDeliveryOnce,
  isExternalDelivery,
} from './job-external-effect.helper';
import { JobLeaseLostError, type LeasedJob } from './job-lease.helper';
import { recheckGateOrBlock } from './job-gate.helper';
import { handleJobFailure } from './job-drain-failure.helper';
import { admitTenantJob } from '../domain-persistence/tenant-archive-admission.helper';
import { QueuedIntentAuthorityGate } from './queued-intent-authority.helper';
import { refuseUnmodelledExecution } from '../release-authority/release-authority-execution-boundary.helper';

export type DrainOutcome = 'done' | 'failed' | 'retry' | 'blocked' | 'lost';

export interface DrainJobDeps {
  prisma: PrismaService;
  logger: Logger;
  sentry: SentryService;
  intentAuthority: QueuedIntentAuthorityGate;
  dispatch: (job: LeasedJob) => Promise<unknown>;
}

/** One leased job: refusal, tenant admission, gate, intent authority, dispatch. */
export async function runDrainJob(
  deps: DrainJobDeps,
  job: LeasedJob,
): Promise<DrainOutcome> {
  await refuseUnmodelledExecution(runDrainJob, job);
  try {
    await admitTenantJob(deps.prisma, job); // FR-011: archived tenant => no new job effect
    const gate = await recheckGateOrBlock(deps.prisma, job);
    if (!gate.open) return 'blocked';
    if ((await deps.intentAuthority.admit(job)) !== 'execute') return 'failed'; // FR-003 (system jobs pass)
    if (isExternalDelivery(job)) {
      return await dispatchExternalDeliveryOnce(
        deps.prisma,
        job,
        () => deps.dispatch(job),
        (stage) => {
          const message = `External ${job.queue} job ${job.id} has an uncertain ${stage} outcome; reconcile by effect id`;
          deps.logger.error(message);
          reportPermanentFailure(deps.logger, deps.sentry, job, message);
        },
      );
    }
    const result = await deps.dispatch(job);
    await persistJobCompletion(deps.prisma, job, result);
    return 'done';
  } catch (error) {
    if (error instanceof JobLeaseLostError) return 'lost';
    const message = error instanceof Error ? error.message : String(error);
    try {
      return (await handleJobFailure(
        deps.prisma,
        deps.logger,
        deps.sentry,
        job,
        message,
      ))
        ? 'failed'
        : 'retry';
    } catch (inner) {
      if (inner instanceof JobLeaseLostError) return 'lost';
      throw inner;
    }
  }
}
