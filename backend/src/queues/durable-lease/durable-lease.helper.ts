import { randomUUID } from 'crypto';
import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { DomainException, ErrorCode } from '../../common/errors';
import {
  DEFAULT_LEASE_MS,
  MAX_LEASE_MS,
  type ClaimedLease,
  type LeaseActorCheck,
  type LeaseAuthorityVerdict,
  type LeaseTerminalStatus,
} from './durable-lease.types';

export type LeaseDb = Pick<
  PrismaService,
  'job_queue' | 'tenants' | 'organizations'
>;

/**
 * Seams a mutation-proof case may replace (FR-004). The default `casWhere`
 * IS the fencing guarantee: dropping `lease_token` lets a stale worker win.
 */
export interface LeaseDeps {
  casWhere: (id: string, leaseToken: string) => Prisma.job_queueWhereInput;
  now: () => Date;
  newToken: () => string;
}

export const DEFAULT_LEASE_DEPS: LeaseDeps = {
  casWhere: (id, leaseToken) => ({ id, lease_token: leaseToken }),
  now: () => new Date(),
  newToken: () => randomUUID(),
};

const logger = new Logger('DurableLease');

/** Claimable now: never-claimed due work, or a generation whose lease expired. */
function claimableWhere(now: Date): Prisma.job_queueWhereInput {
  return {
    OR: [
      { status: 'pending', run_after: { lte: now } },
      { status: 'processing', lease_expires_at: { lt: now } },
    ],
  };
}

/**
 * Claim one job of `queue`. The update is a compare-and-set on the previous
 * generation's `lease_token` AND on claimability, so of two racing claimers
 * exactly one wins, and a live (unexpired) generation is never taken. The
 * job's `effect_id` is assigned once and never changes across generations.
 */
export async function claimExpiredGeneration(
  db: LeaseDb,
  queue: string,
  workerId: string,
  leaseMs: number = DEFAULT_LEASE_MS,
  deps: LeaseDeps = DEFAULT_LEASE_DEPS,
): Promise<ClaimedLease | null> {
  const ms = Math.min(Math.max(leaseMs, 1_000), MAX_LEASE_MS);
  const now = deps.now();
  const candidate = await db.job_queue.findFirst({
    where: { queue, ...claimableWhere(now) },
    orderBy: [{ run_after: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      queue: true,
      name: true,
      payload: true,
      status: true,
      lease_token: true,
      effect_id: true,
      tenant_id: true,
      organization_id: true,
      attempts: true,
      max_attempts: true,
    },
  });
  if (!candidate) return null;
  const leaseToken = deps.newToken();
  const effectId = candidate.effect_id ?? randomUUID();
  const leaseExpiresAt = new Date(now.getTime() + ms);
  const won = await db.job_queue.updateMany({
    where: {
      id: candidate.id,
      lease_token: candidate.lease_token, // CAS on the generation read above
      ...claimableWhere(now),
    },
    data: {
      status: 'processing',
      lease_token: leaseToken,
      lease_expires_at: leaseExpiresAt,
      claimed_by: workerId,
      effect_id: effectId,
      locked_at: now,
      attempts: { increment: 1 },
      updated_at: now,
    },
  });
  if (won.count !== 1) return null; // another instance claimed this generation
  const recovered = candidate.status === 'processing';
  if (recovered) {
    logger.warn(
      JSON.stringify({
        metric: 'job_generation_claim_total',
        queue,
        recovered,
      }),
    );
  }
  return {
    id: candidate.id,
    queue: candidate.queue,
    name: candidate.name,
    payload: candidate.payload,
    leaseToken,
    leaseExpiresAt,
    effectId,
    tenantId: candidate.tenant_id,
    organizationId: candidate.organization_id,
    attempts: candidate.attempts + 1,
    maxAttempts: candidate.max_attempts,
    recovered,
  };
}

/**
 * Revalidate authority before (re)starting work: the tenant and school must
 * still be active, and the operation-specific actor check must pass. Explicit
 * tenant predicates on every read (service_role bypasses RLS).
 */
export async function revalidateLeaseAuthority(
  db: LeaseDb,
  lease: ClaimedLease,
  actorCheck?: LeaseActorCheck,
): Promise<LeaseAuthorityVerdict> {
  // A tenant-less job would need a catalogued global queue (feature 95 closed
  // list, not yet defined): deny by default.
  if (!lease.tenantId) return 'TENANT_SCOPE_MISSING';
  const tenant = await db.tenants.findFirst({
    where: { id: lease.tenantId },
    select: { is_active: true },
  });
  if (!tenant || tenant.is_active === false) return 'TENANT_INACTIVE';
  if (lease.organizationId) {
    const school = await db.organizations.findFirst({
      where: { id: lease.organizationId, tenant_id: lease.tenantId },
      select: { is_active: true },
    });
    if (!school || school.is_active === false) return 'SCHOOL_INACTIVE';
  }
  if (!actorCheck || !(await actorCheck(lease))) return 'ACTOR_UNAUTHORIZED';
  return 'OK';
}

function stale(lease: ClaimedLease): DomainException {
  logger.warn(
    JSON.stringify({
      metric: 'job_stale_completion_rejected_total',
      queue: lease.queue,
    }),
  );
  return new DomainException(
    ErrorCode.JOB_LEASE_STALE,
    'This job lease generation is no longer current',
  );
}

/** CAS-guarded write by the current generation only; a stale worker throws. */
async function casUpdate(
  db: LeaseDb,
  lease: ClaimedLease,
  data: Prisma.job_queueUpdateManyMutationInput,
  deps: LeaseDeps,
): Promise<void> {
  const res = await db.job_queue.updateMany({
    where: {
      ...deps.casWhere(lease.id, lease.leaseToken),
      status: 'processing',
    },
    data: { ...data, updated_at: deps.now() },
  });
  if (res.count !== 1) throw stale(lease);
}

/** Complete or fail the job. The stale worker's completion loses the CAS. */
export function completeLease(
  db: LeaseDb,
  lease: ClaimedLease,
  status: LeaseTerminalStatus,
  lastError: string | null = null,
  deps: LeaseDeps = DEFAULT_LEASE_DEPS,
): Promise<void> {
  return casUpdate(
    db,
    lease,
    {
      status,
      last_error: lastError,
      lease_expires_at: null,
      locked_at: null,
    },
    deps,
  );
}

/** Hand the job back for a later generation (same effect_id is kept). */
export function releaseLease(
  db: LeaseDb,
  lease: ClaimedLease,
  delayMs: number,
  lastError: string,
  deps: LeaseDeps = DEFAULT_LEASE_DEPS,
): Promise<void> {
  const runAfter = new Date(deps.now().getTime() + Math.max(delayMs, 0));
  return casUpdate(
    db,
    lease,
    {
      status: 'pending',
      run_after: runAfter,
      last_error: lastError,
      lease_expires_at: null,
      locked_at: null,
    },
    deps,
  );
}

/** Park the job: authority revoked or effect needs operator reconciliation. */
export function blockLease(
  db: LeaseDb,
  lease: ClaimedLease,
  reason: string,
  deps: LeaseDeps = DEFAULT_LEASE_DEPS,
): Promise<void> {
  return casUpdate(
    db,
    lease,
    {
      status: 'blocked',
      last_error: reason,
      lease_expires_at: null,
      locked_at: null,
    },
    deps,
  );
}

/** Extend a live lease; fails (stale) once another generation has claimed it. */
export async function extendLease(
  db: LeaseDb,
  lease: ClaimedLease,
  leaseMs: number = DEFAULT_LEASE_MS,
  deps: LeaseDeps = DEFAULT_LEASE_DEPS,
): Promise<ClaimedLease> {
  const now = deps.now();
  const leaseExpiresAt = new Date(
    now.getTime() + Math.min(leaseMs, MAX_LEASE_MS),
  );
  const res = await db.job_queue.updateMany({
    where: {
      ...deps.casWhere(lease.id, lease.leaseToken),
      status: 'processing',
      lease_expires_at: { gt: now },
    },
    // locked_at is refreshed too, so the legacy JobReaperService (which keys
    // on locked_at) never reclaims a live, extended lease.
    data: { lease_expires_at: leaseExpiresAt, locked_at: now, updated_at: now },
  });
  if (res.count !== 1) throw stale(lease);
  return { ...lease, leaseExpiresAt };
}
