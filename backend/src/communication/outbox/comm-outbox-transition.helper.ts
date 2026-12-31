import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  INDETERMINATE_LEASE,
  OUTBOX_DISPATCHING,
  OUTBOX_INDETERMINATE,
  OUTBOX_LEASE_MS,
  OUTBOX_LEASED,
  OUTBOX_QUEUED,
  type OutboxTerminalState,
} from './comm-outbox-rules.helper';
import type { ClaimedOutboxRow } from './comm-outbox-recheck.helper';
import { syncRecipientOperation } from './comm-recipient-operation-sync.helper';

type TransitionClient = Pick<PrismaService, '$queryRaw' | '$transaction'>;

/**
 * features/feature-09 FR-023. Lease claim and compare-and-set transitions for the
 * outbox worker. A row is claimed by one statement that moves queued to leased and
 * bumps its generation under FOR UPDATE SKIP LOCKED, so concurrent workers never
 * claim the same row. Every later transition names the generation it read and
 * succeeds only if that generation is still current.
 */
export async function claimOutboxRows(
  prisma: Pick<PrismaService, '$queryRaw'>,
  limit: number,
  now: Date,
  held: readonly string[] = [],
): Promise<ClaimedOutboxRow[]> {
  const leaseUntil = new Date(now.getTime() + OUTBOX_LEASE_MS);
  const notHeld = held.length
    ? Prisma.sql`AND tenant_id <> ALL(${[...held]}::uuid[])`
    : Prisma.empty;
  return prisma.$queryRaw<ClaimedOutboxRow[]>(Prisma.sql`
    WITH picked AS (
      SELECT id FROM public.comm_outbox
       WHERE state = ${OUTBOX_QUEUED}
         AND (not_before IS NULL OR not_before <= ${now})
         ${notHeld}
       ORDER BY created_at ASC
       LIMIT ${limit}
       FOR UPDATE SKIP LOCKED
    )
    UPDATE public.comm_outbox o
       SET state = ${OUTBOX_LEASED},
           generation = o.generation + 1,
           lease_expires_at = ${leaseUntil},
           updated_at = ${now}
      FROM picked
     WHERE o.id = picked.id
    RETURNING o.id, o.tenant_id, o.organization_id, o.purpose,
      o.recipient_relationship_id, o.body, o.generation, o.enqueued_by,
      o.effect_id, o.message_id, o.recipient_operation_id, o.budget_version`);
}

/**
 * A worker that died before the effect marker left a leased row: it is safe to queue
 * again. A worker that died after the marker (dispatching) may have produced a provider
 * effect, so the row becomes indeterminate and holds its reservation; it is never
 * resent blind. Returns the ids moved to indeterminate.
 */
export async function reclaimExpiredLeases(
  prisma: TransitionClient,
  limit: number,
  now: Date,
): Promise<{ requeued: number; indeterminate: number }> {
  const requeued = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    UPDATE public.comm_outbox
       SET state = ${OUTBOX_QUEUED}, lease_expires_at = NULL,
           generation = generation + 1, updated_at = ${now}
     WHERE id IN (
       SELECT id FROM public.comm_outbox
        WHERE state = ${OUTBOX_LEASED} AND lease_expires_at < ${now}
        LIMIT ${limit} FOR UPDATE SKIP LOCKED)
    RETURNING id`);
  const unknown = await prisma.$transaction(async (tx) => {
    const moved = await tx.$queryRaw<
      Array<{
        id: string;
        tenant_id: string;
        organization_id: string;
        recipient_operation_id: string | null;
      }>
    >(
      Prisma.sql`
      UPDATE public.comm_outbox
         SET state = ${OUTBOX_INDETERMINATE}, suppression_reason = ${INDETERMINATE_LEASE},
             lease_expires_at = NULL, generation = generation + 1, updated_at = ${now}
       WHERE id IN (
         SELECT id FROM public.comm_outbox
          WHERE state = ${OUTBOX_DISPATCHING} AND lease_expires_at < ${now}
          LIMIT ${limit} FOR UPDATE SKIP LOCKED)
      RETURNING id, tenant_id, organization_id, recipient_operation_id`,
    );
    if (moved.length > 0) {
      await tx.audit_logs.createMany({
        data: moved.map((row) => ({
          tenant_id: row.tenant_id,
          user_id: null,
          action: 'UPDATE',
          resource_type: 'comm_outbox',
          resource_id: row.id,
          changes: { state: OUTBOX_INDETERMINATE, reason: INDETERMINATE_LEASE },
          status: 'success',
        })),
      });
    }
    for (const row of moved) {
      await syncRecipientOperation(tx, row, {
        state: OUTBOX_INDETERMINATE,
        reason: INDETERMINATE_LEASE,
        now,
      });
    }
    return moved.length;
  });
  return { requeued: requeued.length, indeterminate: unknown };
}

/** Provider and account the effect is about to use (FR-013 account provenance). */
export interface OutboxEffectProvenance {
  provider: string;
  accountRef: string | null;
}

/**
 * Marks the effect: leased to dispatching, extending the lease and recording the
 * provider and account before the call, so an indeterminate row always names the
 * account whose authenticated status alone may resolve it. Null if CAS lost.
 */
export async function markDispatching(
  prisma: Pick<PrismaService, '$transaction'>,
  row: ClaimedOutboxRow,
  now: Date,
  provenance?: OutboxEffectProvenance,
): Promise<number | null> {
  return prisma.$transaction(async (tx) => {
    const result = await tx.comm_outbox.updateMany({
      where: {
        id: row.id,
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        state: OUTBOX_LEASED,
        generation: row.generation,
      },
      data: {
        state: OUTBOX_DISPATCHING,
        generation: { increment: 1 },
        lease_expires_at: new Date(now.getTime() + OUTBOX_LEASE_MS),
        updated_at: now,
        ...(provenance
          ? {
              provider: provenance.provider,
              provider_account_ref: provenance.accountRef,
              attempt: { increment: 1 },
            }
          : {}),
      },
    });
    if (result.count !== 1) return null;
    await syncRecipientOperation(tx, row, {
      state: OUTBOX_DISPATCHING,
      now,
      provider: provenance?.provider,
      accountRef: provenance?.accountRef,
      attemptIncrement: provenance !== undefined,
      leaseExpiresAt: new Date(now.getTime() + OUTBOX_LEASE_MS),
    });
    return row.generation + 1;
  });
}

/**
 * FR-026 AC-006 quiet-hours deferral: leased back to queued with not_before at the
 * window end, by CAS on generation, with its audit row in the same transaction. The
 * reservation is held; the claim skips the row until not_before, and the next claim
 * rechecks every gate again. Returns false when the CAS lost.
 */
export async function deferOutboxRow(
  prisma: Pick<PrismaService, '$transaction'>,
  row: ClaimedOutboxRow,
  generation: number,
  notBefore: Date,
  reason: string,
  now: Date,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const result = await tx.comm_outbox.updateMany({
      where: {
        id: row.id,
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        state: OUTBOX_LEASED,
        generation,
      },
      data: {
        state: OUTBOX_QUEUED,
        not_before: notBefore,
        lease_expires_at: null,
        generation: { increment: 1 },
        updated_at: now,
      },
    });
    if (result.count !== 1) return false;
    await tx.audit_logs.create({
      data: {
        tenant_id: row.tenant_id,
        user_id: null,
        action: 'UPDATE',
        resource_type: 'comm_outbox',
        resource_id: row.id,
        changes: {
          state: OUTBOX_QUEUED,
          reason,
          not_before: notBefore.toISOString(),
        },
        status: 'success',
      },
    });
    await syncRecipientOperation(tx, row, {
      state: OUTBOX_QUEUED,
      now,
    });
    return true;
  });
}

/**
 * Moves a row to a terminal state by compare-and-set on (state, generation) and writes
 * the audit row in the same transaction. A suppressed or failed row releases its
 * reservation (released_at). Returns false when the CAS lost, writing nothing.
 */
export async function finishOutboxRow(
  prisma: Pick<PrismaService, '$transaction'>,
  row: ClaimedOutboxRow,
  from: { state: string; generation: number },
  to: {
    state: OutboxTerminalState;
    reason?: string;
    providerReference?: string;
    /** Exact cost in minor units with currency; null when unverified. */
    cost?: { minor: Prisma.Decimal; currency: string } | null;
    releases: boolean;
  },
  now: Date,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const result = await tx.comm_outbox.updateMany({
      where: {
        id: row.id,
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        state: from.state,
        generation: from.generation,
      },
      data: {
        state: to.state,
        suppression_reason: to.reason ?? null,
        provider_reference: to.providerReference ?? null,
        released_at: to.releases ? now : null,
        ...(to.cost !== undefined
          ? {
              cost_minor: to.cost?.minor ?? null,
              cost_currency: to.cost?.currency ?? null,
            }
          : {}),
        lease_expires_at: null,
        generation: { increment: 1 },
        updated_at: now,
      },
    });
    if (result.count !== 1) return false;
    await syncRecipientOperation(tx, row, {
      state: to.state,
      now,
      reason: to.reason ?? null,
      providerReference: to.providerReference,
      cost: to.cost,
      leaseExpiresAt: null,
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: row.tenant_id,
        user_id: null,
        action: 'UPDATE',
        resource_type: 'comm_outbox',
        resource_id: row.id,
        changes: { state: to.state, reason: to.reason ?? null },
        status: 'success',
      },
    });
    return true;
  });
}
