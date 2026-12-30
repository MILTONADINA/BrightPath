import { createHash } from 'node:crypto';
import type { ScheduledControlPlaneJob } from './scheduled-control-plane.catalogue';
import { isPlainObject } from './release-authority-canonical.helper';

export interface ScheduledRunResult {
  ok: boolean;
  receipt_id: string;
  outcome: string;
  counters: Record<string, number | boolean>;
  replayed?: true;
}

function receiptId(value: string): string {
  const hash = createHash('sha256').update(value).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
}

/** Indexed, deterministic primary keys; no timestamp tie can hide a terminal fact. */
export function scheduledRunIdentity(
  target: string,
  job: ScheduledControlPlaneJob,
  now: Date,
) {
  const slot = Math.floor(now.getTime() / (job.periodSeconds * 1000));
  const seed = `${target}:${job.operation}:${slot}`;
  return {
    id: receiptId(`${seed}:start`),
    terminalId: receiptId(`${seed}:terminal`),
    slot,
  };
}

export function scheduledRunFact(
  job: ScheduledControlPlaneJob,
  runId: string,
  outcome: string,
  factId?: string,
) {
  return {
    id: factId,
    action: 'scheduler.run',
    resource_type: 'scheduled_control_plane_run',
    resource_id: runId,
    outcome_code: outcome,
    actor_id: null,
    details: { operation: job.operation, item_bound: job.bound },
  };
}

/** Closed, count-only projection: never persist fence ids, messages or payloads. */
export function scheduledOutcomeCounters(
  value: unknown,
): Record<string, number | boolean> {
  if (!isPlainObject(value)) return {};
  const counters: Record<string, number | boolean> = {};
  for (const field of [
    'processed',
    'failed',
    'remaining',
    'blocked',
    'disabled',
    'deleted',
    'backlog',
    'claimed',
    'accepted',
    'suppressed',
    'deferred',
    'indeterminate',
    'lostLease',
    'providerConfigured',
    'ran',
    'expired',
    'already_expired',
    'scanned',
    'ready',
    'verified',
    'issued',
    'issuance_stuck',
    'scopes',
    'sealed',
    'checkpoints_written',
    'errors',
    'stale_checkpoints',
    'bulk_import_jobs',
    'bulk_import_rows',
    'bulk_import_remaining',
    'bulk_import_reconciliation',
  ]) {
    const count = value[field];
    if (
      typeof count === 'boolean' ||
      (typeof count === 'number' && Number.isSafeInteger(count) && count >= 0)
    )
      counters[field] = count;
  }
  if (isPlainObject(value.bulkImports))
    for (const field of ['jobs', 'rows', 'remaining', 'reconciliation']) {
      const count = value.bulkImports[field];
      if (
        typeof count === 'number' &&
        Number.isSafeInteger(count) &&
        count >= 0
      )
        counters[`bulk_import_${field}`] = count;
    }
  return counters;
}
