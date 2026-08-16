import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from './queue.constants';
import { assertReportDeliveryResult } from './report-delivery-result';
import { assertImportJobResult } from './import-job-result';

interface CompletionJob {
  id: string;
  queue: string;
  payload: unknown;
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
      ...(job.queue === QUEUE_NAMES.REPORT || job.queue === QUEUE_NAMES.IMPORT
        ? { payload: resultPayload(job.payload, result, job.queue) }
        : {}),
      last_error: null,
      locked_at: null,
      updated_at: new Date(),
    },
  });
}
