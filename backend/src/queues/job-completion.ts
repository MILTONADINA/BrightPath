import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from './queue.constants';
import { assertReportDeliveryResult } from './report-delivery-result';
import { assertImportJobResult } from './import-job-result';
import { fencedJobUpdate, RELEASED_LEASE } from './job-lease.helper';

interface CompletionJob {
  id: string;
  queue: string;
  payload: unknown;
  lease_token: string;
}

function resultPayload(
  payload: unknown,
  result: unknown,
  queue: string,
): Prisma.InputJsonValue {
  const request =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : { request: payload };
  return {
    ...request,
    result:
      queue === QUEUE_NAMES.REPORT
        ? assertReportDeliveryResult(result)
        : assertImportJobResult(result),
  } as unknown as Prisma.InputJsonValue;
}

/**
 * Persist the result atomically with the completed status, ONLY while the
 * caller still holds the job's lease (FR-002). A stale claimant receives
 * `JOB.LEASE.LOST` and the current holder's outcome is the only one kept.
 */
export async function persistJobCompletion(
  prisma: PrismaService,
  job: CompletionJob,
  result: unknown,
  effectConfirmed = false,
): Promise<void> {
  await fencedJobUpdate(prisma, job, {
    status: 'completed',
    ...(job.queue === QUEUE_NAMES.REPORT || job.queue === QUEUE_NAMES.IMPORT
      ? { payload: resultPayload(job.payload, result, job.queue) }
      : {}),
    ...(effectConfirmed ? { effect_state: 'reconciled' } : {}),
    last_error: null,
    ...RELEASED_LEASE,
  });
}
