import { PrismaService } from '../prisma/prisma.service';
import { persistJobCompletion } from './job-completion';
import { operationPolicyFor } from './job-operation-policy';
import { fencedJobUpdate, RELEASED_LEASE } from './job-lease.helper';
import { admitTenantProviderEffect } from '../domain-persistence/tenant-archive-admission.helper';
import { refuseUnmodelledExecution } from '../release-authority/release-authority-execution-boundary.helper';

interface ExternalEffectJob {
  id: string;
  queue: string;
  name?: string;
  tenant_id?: string | null;
}

export function isExternalDelivery(job: ExternalEffectJob): boolean {
  return operationPolicyFor(job.queue)?.external === true;
}

/**
 * Persist an at-most-once marker before a billed outbound delivery, under the
 * caller's lease. The reaper never re-queues `dispatching`: an expired lease
 * there becomes `effect_state = 'indeterminate'` for reconciliation by effect
 * id (FR-005). A dispatch error or timeout is NEVER recorded as success.
 */
export async function dispatchExternalDeliveryOnce(
  prisma: PrismaService,
  job: ExternalEffectJob & { payload: unknown; lease_token: string },
  dispatch: () => Promise<unknown>,
  reportUncertain: (stage: 'dispatch' | 'completion') => void,
  checkClaim?: Parameters<typeof fencedJobUpdate>[3],
): Promise<'done' | 'failed'> {
  await refuseUnmodelledExecution(dispatchExternalDeliveryOnce, job);
  // FR-011: an archived tenant starts no new outbound provider effect; the
  // denial precedes the marker, so nothing is left `dispatching`.
  await admitTenantProviderEffect(prisma, job);
  await fencedJobUpdate(
    prisma,
    job,
    {
      status: 'dispatching',
      effect_state: 'dispatched',
      last_error: null,
    },
    checkClaim,
  );

  let result: unknown;
  try {
    result = await dispatch();
  } catch {
    reportUncertain('dispatch');
    try {
      await fencedJobUpdate(prisma, job, {
        status: 'failed',
        effect_state: 'indeterminate',
        last_error: 'JOB.EFFECT.INDETERMINATE',
        ...RELEASED_LEASE,
      });
    } catch {
      // Keep `dispatching`: the reaper marks it indeterminate on lease expiry.
    }
    return 'failed';
  }

  try {
    await persistJobCompletion(prisma, job, result, true);
    return 'done';
  } catch {
    reportUncertain('completion');
    // Never convert the durable pre-effect marker back to pending after send.
    return 'failed';
  }
}
