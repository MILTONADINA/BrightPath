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
    const won = await tx.tenant_cancellations.updateMany({
      where: {
        id: row.id,
        tenant_id: row.tenant_id,
        billing_stop_state: 'pending',
        version: row.version,
      },
      data: {
        billing_stop_state: next.state,
        billing_stop_ref: next.ref,
        billing_stop_attempts: { increment: 1 },
        version: { increment: 1 },
      },
    });
    if (won.count === 1 && (actorUserId || next.state !== 'pending')) {
      await recordCancellationFact(tx, {
        tenantId: row.tenant_id,
        cancellationId: row.id,
        actorUserId,
        fact: `billing_stop_${next.state}` as const,
        detail: { attempt: row.billing_stop_attempts + 1 },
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
): Promise<void> {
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
}
