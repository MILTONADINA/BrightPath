import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from './queue.constants';
import { persistJobCompletion } from './job-completion';
import { admitTenantProviderEffect } from '../domain-persistence/tenant-archive-admission.helper';

interface ExternalEffectJob {
  id: string;
  queue: string;
  name?: string;
  tenant_id?: string | null;
}

export function isExternalDelivery(job: ExternalEffectJob): boolean {
  return job.queue === QUEUE_NAMES.EMAIL || job.queue === QUEUE_NAMES.SMS;
}

/**
 * Persist an at-most-once marker before a billed outbound delivery. The reaper
 * only reclaims `processing`, so a worker death after this write is surfaced as
 * `dispatching` for manual reconciliation and can never auto-send twice.
 */
export async function dispatchExternalDeliveryOnce(
  prisma: PrismaService,
  job: ExternalEffectJob & { payload: unknown },
  dispatch: () => Promise<unknown>,
  reportUncertain: (stage: 'dispatch' | 'completion') => void,
): Promise<'done' | 'failed'> {
  // FR-011: an archived tenant starts no new outbound provider effect; the
  // denial precedes the marker, so nothing is left `dispatching`.
  await admitTenantProviderEffect(prisma, job);
  await prisma.job_queue.update({
    where: { id: job.id },
    data: {
      status: 'dispatching',
      last_error: null,
      updated_at: new Date(),
    },
  });

  let result: unknown;
  try {
    result = await dispatch();
  } catch {
    reportUncertain('dispatch');
    try {
      await prisma.job_queue.update({
        where: { id: job.id },
        data: {
          status: 'failed',
          last_error:
            'External delivery outcome is uncertain; reconcile manually',
          updated_at: new Date(),
        },
      });
    } catch {
      // Keep `dispatching`: it is intentionally outside the reaper retry set.
    }
    return 'failed';
  }

  try {
    await persistJobCompletion(prisma, job, result);
    return 'done';
  } catch {
    reportUncertain('completion');
    // Never convert the durable pre-effect marker back to pending after send.
    return 'failed';
  }
}
