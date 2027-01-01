import { Logger } from '@nestjs/common';
import {
  guardianBarred,
  lockGuardianDispatch,
  GUARDIAN_PAUSED_REASON,
} from '../identity/guardian-hold-recipient.helper';
import { PrismaService } from '../prisma/prisma.service';
import { SentryService } from '../common/monitoring/sentry.service';
import { reportPermanentFailure } from './job-failure-reporter';
import { persistJobCompletion } from './job-completion';
import {
  dispatchExternalDeliveryOnce,
  isExternalDelivery,
} from './job-external-effect.helper';
import {
  fencedJobUpdate,
  JobLeaseLostError,
  RELEASED_LEASE,
  type LeasedJob,
} from './job-lease.helper';
import {
  admitJobPayload,
  type AdmittedJob,
  type JobPayloadRefusal,
} from './job-payload.helper';
import { recheckGateOrBlock } from './job-gate.helper';
import { handleJobFailure } from './job-drain-failure.helper';
import { admitTenantJob } from '../domain-persistence/tenant-archive-admission.helper';
import { QueuedIntentAuthorityGate } from './queued-intent-authority.helper';
import { refuseUnmodelledExecution } from '../release-authority/release-authority-execution-boundary.helper';

export type DrainOutcome = 'done' | 'failed' | 'retry' | 'blocked' | 'lost';

class PausedRecipient extends Error {}

async function withholdJob(deps: DrainJobDeps, job: LeasedJob) {
  await fencedJobUpdate(
    deps.prisma,
    job,
    {
      status: 'failed',
      attempts: job.attempts + 1,
      last_error: GUARDIAN_PAUSED_REASON,
      payload: {},
      ...RELEASED_LEASE,
    },
    async (tx) => {
      if (job.tenant_id)
        await tx.audit_logs.create({
          data: {
            tenant_id: job.tenant_id,
            action: 'notification.withheld',
            resource_type: 'job_queue',
            resource_id: job.id,
            status: 'success',
            changes: { reason: GUARDIAN_PAUSED_REASON },
          },
        });
    },
    true,
  );
  deps.logger.warn(GUARDIAN_PAUSED_REASON);
  return 'failed' as const;
}

export interface DrainJobDeps {
  prisma: PrismaService;
  logger: Logger;
  sentry: SentryService;
  intentAuthority: QueuedIntentAuthorityGate;
  dispatch: (job: LeasedJob, admitted: AdmittedJob) => Promise<unknown>;
}

/**
 * INV-SEC-113: a payload that does not parse for its kind, or names another
 * scope than its row, is failed permanently (a malformed payload never
 * becomes valid, so no retry) with a fixed reason code. The log line and the
 * permanent-failure report carry the job id, queue, name and reason only.
 */
async function refuseJobPayload(
  deps: DrainJobDeps,
  job: LeasedJob,
  reason: JobPayloadRefusal,
): Promise<DrainOutcome> {
  const attempts = job.attempts + 1;
  await fencedJobUpdate(deps.prisma, job, {
    status: 'failed',
    attempts,
    last_error: reason,
    ...RELEASED_LEASE,
  });
  deps.logger.warn(
    `metric=job_payload_refused_total job_id=${job.id} queue=${job.queue} name=${job.name} reason=${reason}`,
  );
  const safe = { ...job, payload: null, attempts };
  reportPermanentFailure(deps.logger, deps.sentry, safe, reason);
  return 'failed';
}

/** One leased job: refusal, payload admission, tenant admission, gate, intent authority, dispatch. */
export async function runDrainJob(
  deps: DrainJobDeps,
  job: LeasedJob,
): Promise<DrainOutcome> {
  await refuseUnmodelledExecution(runDrainJob, job);
  try {
    const admission = admitJobPayload(job); // INV-SEC-113: before any effect
    if (!admission.ok)
      return await refuseJobPayload(deps, job, admission.reason);
    const { admitted } = admission;
    await admitTenantJob(deps.prisma, job); // FR-011: archived tenant => no new job effect
    const gate = await recheckGateOrBlock(deps.prisma, job);
    if (!gate.open) return 'blocked';
    if ((await deps.intentAuthority.admit(job)) !== 'execute') return 'failed'; // FR-003 (system jobs pass)
    if (isExternalDelivery(job)) {
      let checkClaim: Parameters<typeof fencedJobUpdate>[3];
      if (
        admitted.kind === 'tenant' &&
        (admitted.queue === 'email' || admitted.queue === 'sms')
      ) {
        const { to, recipients, recipientId } = admitted.data;
        const addresses: unknown[] = Array.isArray(recipients)
          ? recipients.map(
              (item: { email?: string; phone?: string }) =>
                item.email ?? item.phone,
            )
          : Array.isArray(to)
            ? to
            : [to];
        const tenant = job.tenant_id;
        if (
          !tenant ||
          !addresses.length ||
          !addresses.every(
            (address): address is string => typeof address === 'string',
          )
        )
          return await withholdJob(deps, job);
        const barred = (db: Parameters<typeof guardianBarred>[0]) =>
          guardianBarred(
            db,
            tenant,
            null,
            null,
            typeof recipientId === 'string' ? recipientId : null,
            addresses,
          );
        if (await barred(deps.prisma)) return await withholdJob(deps, job);
        checkClaim = async (tx) => {
          await lockGuardianDispatch(tx, tenant, 'dispatch');
          // Throw inside the marker transaction: a late hold rolls it back.
          if (await barred(tx)) throw new PausedRecipient();
        };
      }
      return await dispatchExternalDeliveryOnce(
        deps.prisma,
        job,
        () => deps.dispatch(job, admitted),
        (stage) => {
          const message = `External ${job.queue} job ${job.id} has an uncertain ${stage} outcome; reconcile by effect id`;
          deps.logger.error(message);
          reportPermanentFailure(deps.logger, deps.sentry, job, message);
        },
        checkClaim,
      ).catch((error: unknown) => {
        if (error instanceof PausedRecipient) return withholdJob(deps, job);
        throw error;
      });
    }
    const result = await deps.dispatch(job, admitted);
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
