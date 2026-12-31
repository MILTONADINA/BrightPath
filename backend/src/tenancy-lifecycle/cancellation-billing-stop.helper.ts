import { lockTenantRow } from './tenant-restriction.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  billingStopState,
  readCancellation,
  recordCancellationFact,
  type BillingStopOutcome,
  type TenantBillingStopPort,
  type TenantCancellationRow,
} from './tenant-cancellation.helper';

const RETRY_BATCH = 50;

/**
 * One stop attempt and its record. A withdrawn cancellation is never sent. An
 * outcome that did happen is recorded even if the row was withdrawn meanwhile.
 * `actorUserId` is null for the worker, which records no event while the stop
 * stays pending.
 */
export async function attemptBillingStop(
  prisma: PrismaService,
  billing: TenantBillingStopPort,
  row: TenantCancellationRow,
  actorUserId: string | null,
): Promise<TenantCancellationRow> {
  // A batch snapshot is not permission to dispatch. Commit this version's
  // attempt under the same lock as withdrawal before crossing the network.
  const identity = {
    id: row.id,
    tenant_id: row.tenant_id,
    billing_stop_effect_id: row.billing_stop_effect_id,
  };
  const attempt = row.billing_stop_attempts + 1;
  const lost = await prisma.$transaction(async (tx) => {
    await lockTenantRow(tx, row.tenant_id);
    const claim = await tx.tenant_cancellations.updateMany({
      where: {
        ...identity,
        state: 'scheduled',
        billing_stop_state: 'pending',
        version: row.version,
      },
      data: {
        billing_stop_attempts: { increment: 1 },
        version: { increment: 1 },
      },
    });
    return claim.count === 1
      ? null
      : readCancellation(tx, row.tenant_id, row.id);
  });
  if (lost) return lost;
  let result: BillingStopOutcome | 'threw';
  try {
    result = await billing.stop({
      tenantId: row.tenant_id,
      subscriptionId: row.subscription_id,
      effectId: row.billing_stop_effect_id,
      effectiveAt: row.effective_at,
    });
  } catch {
    result = 'threw';
  }
  const next = billingStopState(result);
  return prisma.$transaction(async (tx) => {
    await lockTenantRow(tx, row.tenant_id);
    const current = await readCancellation(tx, row.tenant_id, row.id);
    // Success belongs to the stable effect, not the latest attempt. A stale
    // timeout must never overwrite a confirmation or a withdrawal warning.
    if (current.billing_stop_state === 'stopped') return current;
    if (
      next.state !== 'stopped' &&
      (current.billing_stop_state !== 'pending' ||
        current.billing_stop_attempts !== attempt)
    )
      return current;
    const won = await tx.tenant_cancellations.updateMany({
      where: {
        ...identity,
        billing_stop_state: current.billing_stop_state,
        version: current.version,
      },
      data: {
        billing_stop_state: next.state,
        billing_stop_ref: next.ref,
        version: { increment: 1 },
      },
    });
    if (won.count === 1 && (actorUserId || next.state !== 'pending')) {
      await recordCancellationFact(tx, {
        tenantId: row.tenant_id,
        cancellationId: row.id,
        actorUserId,
        fact: `billing_stop_${next.state}` as const,
        detail: { attempt },
      });
    }
    return readCancellation(tx, row.tenant_id, row.id);
  });
}

/**
 * The lifecycle worker's retry: scheduled cancellations whose stop is still
 * pending, the least tried first. A replayed request may be answered from the
 * idempotency cache, so it cannot be the only retry.
 */
export async function retryPendingBillingStops(
  prisma: PrismaService,
  billing: TenantBillingStopPort,
  logger?: { error: (message: string, detail: string) => void },
): Promise<number> {
  // A failure here is logged and never fails the billing run that calls it.
  let rows: TenantCancellationRow[] = [];
  try {
    rows = await prisma.tenant_cancellations.findMany({
      where: { state: 'scheduled', billing_stop_state: 'pending' },
      orderBy: [{ billing_stop_attempts: 'asc' }, { id: 'asc' }],
      take: RETRY_BATCH,
    });
  } catch (error) {
    logger?.error('Billing stop retry could not read', String(error));
  }
  for (const row of rows) {
    // One tenant's failure never stops the others or the billing run.
    await attemptBillingStop(prisma, billing, row, null).catch(
      (error: unknown) =>
        logger?.error(`Billing stop retry failed for ${row.id}`, String(error)),
    );
  }
  return rows.length;
}
