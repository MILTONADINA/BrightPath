import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { enqueueInTransaction } from '../queues/job-outbox.helper';
import { QUEUE_NAMES } from '../queues/queue.constants';
import { endAllProviderSessions } from './provider-session-revocation.helper';
import { PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS } from './supabase-token-verification.helper';

/**
 * Feature 42 FR-015 ("ambiguous provider logout reconciled") / FR-016: the
 * durable "provider revoke owed" fact of a credential fence, on the existing
 * transactional outbox (public.job_queue, enqueueInTransaction) and retried
 * by the existing drain (JobDrainService) under the operation policy of
 * QUEUE_NAMES.PROVIDER_SESSION_REVOKE: bounded attempts, then a dead letter
 * the drain reports by queue, job id and error class only.
 *
 * The backend cutoff stays the authority: every older session is refused at
 * its next request whatever the provider did. This only reconciles the
 * provider half (a refresh token of an older session must stop minting).
 *
 * The owed revoke is BOUNDED: it ends only the identity's provider sessions
 * that signed in at or before the fence (plus the shared clock tolerance),
 * never the one session a password change keeps. Re-running it, from the
 * drain or from a replay of the completed recovery, can therefore never end a
 * session opened after the fence.
 */
export interface OwedProviderRevoke {
  /** auth.users id; never a client-supplied value. */
  readonly authUserId: string;
  /** The fence's cutoff instant (backend clock, ms). */
  readonly cutoffMs: number;
  /** Provider session the change keeps (password change only), or null. */
  readonly keepSessionId: string | null;
}

export type OwedRecordOutcome = 'RECORDED' | 'NOT_INSTALLED';

const JOB_NAME = 'provider-session-revoke';
const FAILED = 'PROVIDER_SESSION_REVOKE_FAILED';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SETTLE_BATCH = 20;
const logger = new Logger('ProviderRevokeOwed');

const keyPrefix = (userId: string) => `${JOB_NAME}:${userId}:`;

export type { KeptSession } from './session-tracking.helper';

type Tx = Pick<Prisma.TransactionClient, 'job_queue' | '$queryRaw'>;

/**
 * Probed like the BFF routines (to_regprocedure): on a database where the
 * outbox columns or 20261128190000_job_queue_provider_session_revoke.sql are
 * not applied, the fence must still commit (the cutoff is the authority), so
 * that is NOT_INSTALLED, signalled by the caller, never a silent success.
 * Any other failure throws and rolls the fence back.
 */
async function outboxInstalled(tx: Pick<Tx, '$queryRaw'>): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ installed: boolean }>>(Prisma.sql`
    SELECT (
      to_regclass('public.job_queue') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'job_queue'
           AND column_name IN ('dedupe_key', 'effect_state', 'organization_id',
                               'actor_user_id', 'schedule_run_id')
        HAVING count(*) = 5)
      AND NOT EXISTS (
        SELECT 1 FROM pg_constraint c
         WHERE c.conrelid = to_regclass('public.job_queue')
           AND c.conname = 'job_queue_queue_check'
           AND position(${QUEUE_NAMES.PROVIDER_SESSION_REVOKE}::text
                        IN pg_get_constraintdef(c.oid)) = 0)
    ) AS installed`);
  return Array.isArray(rows) && rows[0]?.installed === true;
}

/** Record the owed revoke in the fence's own transaction. */
export async function recordProviderRevokeOwed(
  tx: Tx,
  owed: OwedProviderRevoke,
): Promise<OwedRecordOutcome> {
  if (!(await outboxInstalled(tx))) {
    logger.warn('provider revoke owed not recorded: outbox not installed');
    return 'NOT_INSTALLED';
  }
  await enqueueInTransaction(tx as Prisma.TransactionClient, {
    queue: QUEUE_NAMES.PROVIDER_SESSION_REVOKE,
    name: JOB_NAME,
    payload: { ...owed },
    // A global system job: no tenant, school or actor (closed catalogue class).
    tenantId: null,
    dedupeKey: `${keyPrefix(owed.authUserId)}${owed.cutoffMs}:${owed.keepSessionId ?? '-'}`,
  });
  return 'RECORDED';
}

/** The payload as the drain receives it; anything else fails by class only. */
export function parseOwedProviderRevoke(payload: unknown): OwedProviderRevoke {
  const p =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : {};
  const keep = p.keepSessionId ?? null;
  if (
    typeof p.authUserId !== 'string' ||
    !UUID.test(p.authUserId) ||
    typeof p.cutoffMs !== 'number' ||
    !Number.isSafeInteger(p.cutoffMs) ||
    (keep !== null && (typeof keep !== 'string' || !UUID.test(keep)))
  )
    throw new Error(FAILED);
  return {
    authUserId: p.authUserId,
    cutoffMs: p.cutoffMs,
    keepSessionId: keep,
  };
}

/**
 * The bounded provider delete. Throws one fixed error class: the job's
 * last_error and the drain's logs never carry a token or an identifier.
 */
export async function runOwedProviderRevoke(
  db: Pick<PrismaService, '$executeRaw'>,
  owed: OwedProviderRevoke,
): Promise<number> {
  const boundMs = owed.cutoffMs + PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS * 1000;
  try {
    return await db.$executeRaw(Prisma.sql`
      DELETE FROM auth.sessions
       WHERE user_id = ${owed.authUserId}::uuid
         AND created_at <= to_timestamp(${boundMs}::double precision / 1000)
         AND (${owed.keepSessionId}::uuid IS NULL OR id <> ${owed.keepSessionId}::uuid)`);
  } catch {
    throw new Error(FAILED);
  }
}

/**
 * Retry every owed revoke of the identity that the drain has not claimed,
 * and complete it (compare-and-set on `pending`). Used after the immediate
 * revoke succeeded and by a replay of the completed recovery. Returns the
 * number settled; a failure throws and leaves the rest pending for the drain.
 */
export async function settleOwedProviderRevokes(
  prisma: Pick<PrismaService, 'job_queue' | '$executeRaw'>,
  userId: string,
): Promise<number> {
  const owed = await prisma.job_queue.findMany({
    where: {
      queue: QUEUE_NAMES.PROVIDER_SESSION_REVOKE,
      tenant_id: null,
      status: 'pending',
      dedupe_key: { startsWith: keyPrefix(userId) },
    },
    select: { id: true, payload: true },
    take: SETTLE_BATCH,
  });
  let settled = 0;
  for (const job of owed) {
    await runOwedProviderRevoke(prisma, parseOwedProviderRevoke(job.payload));
    const done = await prisma.job_queue.updateMany({
      where: { id: job.id, tenant_id: null, status: 'pending' },
      data: { status: 'completed', last_error: null, updated_at: new Date() },
    });
    settled += done.count;
  }
  return settled;
}

/**
 * The immediate provider revoke after a fence: end the identity's provider
 * sessions (the kept one excepted), then settle what the fence recorded. A
 * failure is reported to the caller, who signals it; the owed job stays
 * pending for the drain and the cutoff keeps refusing older sessions.
 */
export async function endProviderSessionsAndSettle(
  prisma: Pick<PrismaService, 'job_queue' | '$executeRaw'>,
  userId: string,
  keepSessionId: string | null = null,
): Promise<void> {
  await endAllProviderSessions(prisma, userId, keepSessionId);
  try {
    await settleOwedProviderRevokes(prisma, userId);
  } catch {
    // The sessions are already ended; the drain completes the record.
    logger.warn('owed provider revoke left pending for the drain');
  }
}
