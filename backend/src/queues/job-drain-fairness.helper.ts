import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SentryService } from '../common/monitoring/sentry.service';
import { isStarved } from '../common/graph-workflow-files-offline-jobs-policy-helper';

/** Schedule policy key that governs the durable-job drain itself. */
export const DRAIN_POLICY_KEY = 'job-drain';

export interface DrainPolicy {
  version: number;
  enabled: boolean;
  max_work: number;
  tenant_share_percent: number | null;
  starvation_bound_seconds: number | null;
}

/**
 * FR-009: the drain's fairness, work bound, disable and wait bound come from
 * the versioned `job-drain` policy effective now. With no policy row the drain
 * keeps its pre-feature behaviour (oldest-first, invocation budgets only) and
 * no starvation alert threshold is invented (OPS-ALERTING-THRESHOLDS).
 */
export async function loadDrainPolicy(
  prisma: PrismaService,
): Promise<DrainPolicy | null> {
  const row = await prisma.job_schedule_policies.findFirst({
    where: { policy_key: DRAIN_POLICY_KEY, effective_at: { lte: new Date() } },
    orderBy: { version: 'desc' },
    select: {
      version: true,
      enabled: true,
      max_work: true,
      tenant_share_percent: true,
      starvation_bound_seconds: true,
    },
  });
  return row ?? null;
}

/** Alert when the oldest due job waited beyond the declared bound (ids only). */
export async function reportStarvation(
  prisma: PrismaService,
  logger: Logger,
  sentry: SentryService,
  policy: DrainPolicy,
): Promise<boolean> {
  if (!policy.starvation_bound_seconds) return false;
  const oldest = await prisma.job_queue.findFirst({
    where: { status: 'pending', run_after: { lte: new Date() } },
    orderBy: { run_after: 'asc' },
    select: { id: true, queue: true, run_after: true },
  });
  const now = new Date();
  if (
    !oldest ||
    !isStarved(oldest.run_after, policy.starvation_bound_seconds, now)
  ) {
    return false;
  }
  const ageSeconds = Math.floor(
    (now.getTime() - oldest.run_after.getTime()) / 1000,
  );
  const context = {
    jobId: oldest.id,
    queue: oldest.queue,
    ageSeconds,
    policyVersion: policy.version,
  };
  logger.error(
    `metric=job_age_seconds queue=${oldest.queue} job_id=${oldest.id} age=${ageSeconds} alert=starvation`,
    JSON.stringify(context),
  );
  sentry.captureException(
    new Error('Durable job waited beyond its starvation bound'),
    context,
  );
  return true;
}
