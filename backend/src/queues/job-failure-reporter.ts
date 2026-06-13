import { Logger } from '@nestjs/common';
import { SentryService } from '../common/monitoring/sentry.service';

/** A permanently-failed job, the way the drain knows about it. */
export interface FailedJobInfo {
  id: string;
  queue: string;
  name: string;
  payload: unknown;
  attempts: number;
  tenant_id?: string | null;
}

/** Best-effort identifier for the payload a failed job was carrying. */
export function payloadId(payload: unknown): string {
  if (payload && typeof payload === 'object') {
    const p = payload as Record<string, unknown>;
    for (const key of [
      'id',
      'studentId',
      'classId',
      'reportCardId',
      'receiptId',
      'entityType',
    ]) {
      const v = p[key];
      if (typeof v === 'string' && v) return v;
    }
  }
  return 'unknown';
}

/**
 * Surface a permanently-failed job (receipts, report-cards, SMS, imports) so it
 * is no longer silent: a structured ERROR log + a forward to Sentry. Both
 * carry queue + name + payloadId + last_error and are tenant-aware.
 */
export function reportPermanentFailure(
  logger: Logger,
  sentry: SentryService,
  job: FailedJobInfo,
  lastError: string,
): void {
  const pid = payloadId(job.payload);
  const context = {
    queue: job.queue,
    name: job.name,
    jobId: job.id,
    payloadId: pid,
    tenantId: job.tenant_id ?? null,
    attempts: job.attempts,
    last_error: lastError,
  };
  logger.error(
    `Job permanently failed: queue=${job.queue} name=${job.name} ` +
      `payloadId=${pid} attempts=${job.attempts} last_error=${lastError}`,
    JSON.stringify(context),
  );
  sentry.captureException(
    new Error(
      `Job permanently failed (${job.queue}/${job.name}): ${lastError}`,
    ),
    context,
  );
}
