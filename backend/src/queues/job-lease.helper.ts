import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { allocateFairShare } from '../common/graph-workflow-files-offline-jobs-policy-helper';

/**
 * FR-002 / US-95.1: compare-and-set job leases.
 *
 * claim, heartbeat, complete, fail and block are ALL predicated on the
 * current `lease_token` and an unexpired `lease_expires_at` measured by the
 * DATABASE clock (no instance clock skew). A stale claimant whose lease
 * expired or was reclaimed cannot complete, fail or re-queue the job: it gets
 * `JOB.LEASE.LOST` and the row is untouched. No process-local queue, timer or
 * listener participates: all coordination is in PostgreSQL.
 */

type Db = Prisma.TransactionClient;
type DbWithTx = PrismaService;

export interface LeasedJob {
  id: string;
  queue: string;
  name: string;
  payload: unknown;
  attempts: number;
  max_attempts: number;
  tenant_id: string | null;
  organization_id: string | null;
  actor_user_id: string | null;
  effect_id: string;
  schedule_run_id: string | null;
  lease_token: string;
  lease_expires_at: Date;
}

export interface ClaimOptions {
  limit: number;
  leaseMs: number;
  claimedBy: string;
  /** Per-tenant share of `limit` (FR-009); omitted = oldest-first, no cap. */
  tenantSharePercent?: number;
}

const logger = new Logger('JobLease');

export class JobLeaseLostError extends DomainException {
  constructor(jobId: string) {
    super(ErrorCode.JOB_LEASE_LOST, 'The job lease is no longer held', {
      jobId,
    });
  }
}

/** Prefix of the token hash for logs (never the token itself). */
export function leaseTokenHash(token: string): string {
  return token.replace(/-/g, '').slice(0, 8);
}

/**
 * Atomically claim due jobs. Rows are locked with FOR UPDATE SKIP LOCKED, so a
 * concurrent claimant never sees them; each winner gets a fresh lease token.
 * The effect id is created once and preserved across reclaims.
 */
export async function claimLeasedJobs(
  prisma: DbWithTx,
  opts: ClaimOptions,
): Promise<LeasedJob[]> {
  const limit = Math.min(Math.max(1, Math.floor(opts.limit)), 100);
  const scan = opts.tenantSharePercent ? Math.min(limit * 4, 400) : limit;
  const leaseSeconds = Math.max(1, Math.ceil(opts.leaseMs / 1000));
  return prisma.$transaction(async (tx) => {
    const due = await tx.$queryRaw<
      Array<{ id: string; tenant_id: string | null }>
    >(Prisma.sql`
      SELECT id, tenant_id
      FROM public.job_queue
      WHERE status = 'pending' AND run_after <= now()
      ORDER BY run_after ASC, id ASC
      LIMIT ${scan}
      FOR UPDATE SKIP LOCKED
    `);
    if (due.length === 0) return [];
    const picked = opts.tenantSharePercent
      ? allocateFairShare(due, limit, opts.tenantSharePercent)
      : due.slice(0, limit);
    const ids = picked.map((r) => r.id);
    const rows = await tx.$queryRaw<LeasedJob[]>(Prisma.sql`
      UPDATE public.job_queue
      SET status = 'processing',
          lease_token = gen_random_uuid(),
          lease_expires_at = now() + make_interval(secs => ${leaseSeconds}),
          claimed_by = ${opts.claimedBy},
          effect_id = COALESCE(effect_id, gen_random_uuid()),
          locked_at = now(),
          updated_at = now()
      WHERE id IN (${Prisma.join(ids)}) AND status = 'pending'
      RETURNING id, queue, name, payload, attempts, max_attempts, tenant_id,
                organization_id, actor_user_id, effect_id, schedule_run_id,
                lease_token, lease_expires_at
    `);
    for (const r of rows) {
      logger.log(
        `metric=job_claim_total job_id=${r.id} queue=${r.queue} attempt=${r.attempts + 1} lease=${leaseTokenHash(r.lease_token)}`,
      );
    }
    return rows;
  });
}

/** Lock the row only if the caller still holds a live lease (DB clock). */
async function assertLeaseInTx(
  tx: Db,
  jobId: string,
  token: string,
  beforeEffect = false,
): Promise<void> {
  const held = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id FROM public.job_queue
    WHERE id = ${jobId}::uuid
      AND lease_token = ${token}::uuid
      AND status IN ('processing', 'dispatching')
      AND (${beforeEffect} = false OR (status = 'processing' AND (effect_state IS NULL OR effect_state = 'none')))
      AND lease_expires_at > now()
    FOR UPDATE
  `);
  if (held.length === 0) {
    logger.warn(
      `metric=job_lease_lost_total job_id=${jobId} lease=${leaseTokenHash(token)}`,
    );
    throw new JobLeaseLostError(jobId);
  }
}

/**
 * Apply `data` to the job only while the caller holds its lease. `extra` runs
 * in the same transaction (e.g. the owning transition's own writes).
 */
export async function fencedJobUpdate(
  prisma: DbWithTx,
  job: { id: string; lease_token: string },
  data: Prisma.job_queueUpdateInput,
  extra?: (tx: Db) => Promise<void>,
  requireUnused = false,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    // A live lease alone is not an unused effect marker. Re-entry under the
    // same token must not send twice after dispatching has already committed.
    const beforeEffect =
      data.status === 'dispatching' && data.effect_state === 'dispatched';
    await assertLeaseInTx(
      tx,
      job.id,
      job.lease_token,
      beforeEffect || requireUnused,
    );
    await tx.job_queue.update({
      where: { id: job.id },
      data: { ...data, updated_at: new Date() },
    });
    if (extra) await extra(tx);
  });
}

/** Extend a live lease; a lost lease cannot be revived (FR-002 heartbeat). */
export async function heartbeatLease(
  prisma: Db,
  job: { id: string; lease_token: string },
  leaseMs: number,
): Promise<Date> {
  const secs = Math.max(1, Math.ceil(leaseMs / 1000));
  const rows = await prisma.$queryRaw<
    Array<{ lease_expires_at: Date }>
  >(Prisma.sql`
    UPDATE public.job_queue
    SET lease_expires_at = now() + make_interval(secs => ${secs}), updated_at = now()
    WHERE id = ${job.id}::uuid
      AND lease_token = ${job.lease_token}::uuid
      AND status IN ('processing', 'dispatching')
      AND lease_expires_at > now()
    RETURNING lease_expires_at
  `);
  if (rows.length === 0) throw new JobLeaseLostError(job.id);
  return rows[0].lease_expires_at;
}

/** Fields that release a lease when the job leaves the processing state. */
export const RELEASED_LEASE = {
  lease_token: null,
  lease_expires_at: null,
  claimed_by: null,
  locked_at: null,
} as const;
