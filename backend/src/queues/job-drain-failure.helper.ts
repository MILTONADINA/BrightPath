import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SentryService } from '../common/monitoring/sentry.service';
import { reportPermanentFailure } from './job-failure-reporter';
import { deadLetterData, retryBudgetExhausted } from './job-dead-letter.helper';
import {
  fencedJobUpdate,
  RELEASED_LEASE,
  type LeasedJob,
} from './job-lease.helper';
import { nextAttemptAt, operationPolicyFor } from './job-operation-policy';

/** Lease-fenced failure: retry with declared backoff; true when permanently failed. */
export async function handleJobFailure(
  prisma: PrismaService,
  logger: Logger,
  sentry: SentryService,
  job: LeasedJob,
  error: string,
): Promise<boolean> {
  const policy = operationPolicyFor(job.queue);
  const attempts = job.attempts + 1;
  const max = Math.min(
    job.max_attempts,
    policy?.maxAttempts ?? job.max_attempts,
  );
  if (policy && attempts < max) {
    await fencedJobUpdate(prisma, job, {
      status: 'pending',
      attempts,
      run_after: nextAttemptAt(policy, attempts, new Date()),
      last_error: error,
      ...RELEASED_LEASE,
    });
    logger.warn(
      `Job ${job.id} (${job.queue}) failed, retry ${attempts}/${max}`,
    );
    return false;
  }
  await fencedJobUpdate(prisma, job, {
    ...(retryBudgetExhausted(attempts, max, !!policy)
      ? deadLetterData('MAX_ATTEMPTS_EXHAUSTED')
      : { status: 'failed' }),
    attempts,
    last_error: error,
    ...RELEASED_LEASE,
  });
  reportPermanentFailure(logger, sentry, { ...job, attempts }, error);
  return true;
}
