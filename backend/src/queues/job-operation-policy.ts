import { QUEUE_NAMES } from './queue.constants';
import { fullJitterMs, type JitterRandom } from './job-backoff';

/**
 * FR-005: operation-specific retry and reconciliation contract.
 *
 * Every durable job operation declares its max attempts, backoff, whether it
 * carries an idempotent effect id (`effect_id`), whether its effect is external
 * (at-most-once: never auto-retried after the pre-send marker), and how an
 * indeterminate outcome is reconciled. A timeout is never recorded as success:
 * an external operation whose outcome is unknown ends `effect_state =
 * 'indeterminate'` and waits for its reconcile step.
 *
 * The attempts and backoff below are the values the code already used before
 * feature 95 (job_queue.max_attempts default 3; job-backoff.ts schedules); per-
 * operation lease durations remain OPEN question 1 / LB-33 and are therefore
 * carried over from the reaper's previous 15-minute stale threshold.
 */
export type JobReconcileKind =
  /** No external effect: re-running is safe; reclaim simply re-queues. */
  | 'rerun_idempotent'
  /** External effect with no provider status API: an operator reconciles. */
  | 'manual'
  /** External effect reconciled by a registered `JobEffectReconciler`. */
  | 'reconciler';

export type JobProvider = 'email' | 'sms' | 'storage' | null;

export interface JobOperationPolicy {
  queue: string;
  maxAttempts: number;
  external: boolean;
  provider: JobProvider;
  reconcile: JobReconcileKind;
  /** Lease length in ms (carried-over value; per-queue measurement open, LB-33). */
  leaseMs: number;
  backoffMs: (attempts: number) => number;
}

const CARRIED_OVER_LEASE_MS = 15 * 60 * 1000;

/** Closed catalogue. A queue absent from it is never dispatched (blocked). */
export const JOB_OPERATION_POLICIES: Readonly<
  Record<string, JobOperationPolicy>
> = {
  [QUEUE_NAMES.EMAIL]: {
    queue: QUEUE_NAMES.EMAIL,
    maxAttempts: 3,
    external: true,
    provider: 'email',
    reconcile: 'manual',
    leaseMs: CARRIED_OVER_LEASE_MS,
    backoffMs: (n) => 2000 * Math.pow(2, Math.max(0, n - 1)),
  },
  [QUEUE_NAMES.SMS]: {
    queue: QUEUE_NAMES.SMS,
    maxAttempts: 3,
    external: true,
    provider: 'sms',
    reconcile: 'manual',
    leaseMs: CARRIED_OVER_LEASE_MS,
    backoffMs: () => 5000,
  },
  [QUEUE_NAMES.REPORT]: {
    queue: QUEUE_NAMES.REPORT,
    maxAttempts: 3,
    external: false,
    provider: null,
    reconcile: 'rerun_idempotent',
    leaseMs: CARRIED_OVER_LEASE_MS,
    backoffMs: () => 2000,
  },
  [QUEUE_NAMES.IMPORT]: {
    queue: QUEUE_NAMES.IMPORT,
    maxAttempts: 3,
    external: false,
    provider: null,
    reconcile: 'rerun_idempotent',
    leaseMs: CARRIED_OVER_LEASE_MS,
    backoffMs: () => 2000,
  },
  /**
   * Feature 42 FR-015/FR-016: the provider-session revoke a recovery or a
   * password change owes. A bounded delete of the identity's provider
   * sessions that signed in at or before the fence: re-running it is
   * idempotent and can never end a session opened after the fence, so it is
   * rerun_idempotent. job_queue's default ceiling (3) bounds the attempts;
   * when they are spent the job is dead-lettered (MAX_ATTEMPTS_EXHAUSTED).
   */
  [QUEUE_NAMES.PROVIDER_SESSION_REVOKE]: {
    queue: QUEUE_NAMES.PROVIDER_SESSION_REVOKE,
    maxAttempts: 3,
    external: false,
    provider: null,
    reconcile: 'rerun_idempotent',
    leaseMs: CARRIED_OVER_LEASE_MS,
    backoffMs: (n) => 2000 * Math.pow(2, Math.max(0, n - 1)),
  },
};

/**
 * Operations named by FR-005 that have no durable-queue implementation yet
 * (file scan/purge are disabled under OWNER-FILE-001; provider effects belong
 * to feature 56). They are declared so a job carrying them is refused rather
 * than silently run with defaults.
 */
export const DECLARED_UNIMPLEMENTED_OPERATIONS = [
  'file-scan',
  'file-purge',
  'provider-effect',
] as const;

export function operationPolicyFor(queue: string): JobOperationPolicy | null {
  return Object.prototype.hasOwnProperty.call(JOB_OPERATION_POLICIES, queue)
    ? JOB_OPERATION_POLICIES[queue]
    : null;
}

export function nextAttemptAt(
  policy: JobOperationPolicy,
  attempts: number,
  now: Date,
  random: JitterRandom = Math.random,
): Date {
  // SCALE-4 (INV-SCALE-003): backoffMs is the ceiling; the delay is full jitter over it.
  return new Date(
    now.getTime() + fullJitterMs(policy.backoffMs(attempts), random),
  );
}

/** Outcome a reconciler reports for one effect id. */
export type ReconcileOutcome = 'applied' | 'not_applied' | 'unknown';

export interface JobEffectReconciler {
  queue: string;
  reconcile(
    effectId: string,
    tenantId: string | null,
  ): Promise<ReconcileOutcome>;
}

/** True when an error means "we do not know whether the effect happened". */
export function isIndeterminateError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const name = error.name.toLowerCase();
  const msg = error.message.toLowerCase();
  return (
    name.includes('timeout') ||
    name === 'aborterror' ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('socket hang up') ||
    msg.includes('econnreset')
  );
}
