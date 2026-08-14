import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from './queue.constants';
import { assertReportDeliveryResult } from './report-delivery-result';

interface CompletionJob {
  id: string;
  queue: string;
  payload: unknown;
}

function resultPayload(
  payload: unknown,
  result: unknown,
): Prisma.InputJsonValue {
  const request =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : { request: payload };
  return {
    ...request,
    result: assertReportDeliveryResult(result),
  } as unknown as Prisma.InputJsonValue;
}

/** Persist the report manifest atomically with the completed status. */
export async function persistJobCompletion(
  prisma: PrismaService,
  job: CompletionJob,
  result: unknown,
): Promise<void> {
  await prisma.job_queue.update({
    where: { id: job.id },
    data: {
      status: 'completed',
      ...(job.queue === QUEUE_NAMES.REPORT
        ? { payload: resultPayload(job.payload, result) }
        : {}),
      last_error: null,
      locked_at: null,
      updated_at: new Date(),
    },
  });
}
