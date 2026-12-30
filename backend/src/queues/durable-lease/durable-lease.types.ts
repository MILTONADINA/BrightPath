/**
 * Generic durable-job lease on the existing job_queue table (feature 15
 * FR-005 BP-DURABLE-JOB-EFFECT-001, US-15.2). Column names are owned by
 * feature 95: `lease_token` (uuid, the per-claim fencing generation),
 * `lease_expires_at`, `claimed_by`, `effect_id`, `organization_id`.
 */

/** Default lease length; a live worker extends it before expiry. */
export const DEFAULT_LEASE_MS = 5 * 60 * 1000;
/** Upper bound so a buggy caller cannot hold a job for hours. */
export const MAX_LEASE_MS = 15 * 60 * 1000;
/** Retry delay after an indeterminate effect (reconciled on the next claim). */
export const INDETERMINATE_RETRY_MS = 60 * 1000;

/** One claimed generation of one job. `leaseToken` is the fencing token. */
export interface ClaimedLease {
  id: string;
  queue: string;
  name: string;
  payload: unknown;
  leaseToken: string;
  leaseExpiresAt: Date;
  /** Stable across generations: every generation reconciles this same effect. */
  effectId: string;
  tenantId: string | null;
  organizationId: string | null;
  attempts: number;
  maxAttempts: number;
  /** True when a previous generation's lease expired (worker death). */
  recovered: boolean;
}

export type LeaseAuthorityVerdict =
  | 'OK'
  | 'TENANT_SCOPE_MISSING'
  | 'TENANT_INACTIVE'
  | 'SCHOOL_INACTIVE'
  | 'ACTOR_UNAUTHORIZED';

/**
 * Operation-specific actor re-check, supplied by the job's handler (it knows
 * the actor and capability). Absent means deny: authority is never assumed.
 */
export type LeaseActorCheck = (lease: ClaimedLease) => Promise<boolean>;

export type LeaseTerminalStatus = 'completed' | 'failed';

export type LeasedEffectOutcome =
  'completed' | 'failed' | 'blocked' | 'released';
