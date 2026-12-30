import type { PrismaService } from '../../prisma/prisma.service';
import type { ProviderAdapter } from './provider-adapter.interface';
import type { ProviderOperationAdmission } from './provider-admission.register';
import { writeProviderAudit } from './provider-audit.helper';
import type { ProviderIntentRow } from './provider-intent-ledger.helper';

/** Upper bound on one adapter call; past it the outcome is unknown. */
export const PROVIDER_CALL_TIMEOUT_MS = 20_000;

type Outcome =
  | { kind: 'accepted'; provider_reference: string }
  | { kind: 'rejected_no_effect' }
  | { kind: 'unknown' };

/**
 * Write-ahead claim of the single dispatch (ZERO_OR_ONE). The compare-and-set
 * moves `reserved` + never-dispatched to `indeterminate` + dispatched in one
 * committed transaction BEFORE the provider is contacted, so a crash, timeout
 * or concurrent replay after this point can never send a second request.
 */
export async function claimDispatch(
  prisma: PrismaService,
  row: ProviderIntentRow,
  actorId: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.provider_intents.updateMany({
      where: {
        id: row.id,
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        state: 'reserved',
        dispatched_at: null,
      },
      data: {
        state: 'indeterminate',
        dispatched_at: new Date(),
        version: { increment: 1 },
        updated_at: new Date(),
      },
    });
    if (claimed.count !== 1) return false;
    await writeProviderAudit(tx, {
      tenantId: row.tenant_id,
      organizationId: row.organization_id,
      actorId,
      action: 'payment.intent.indeterminate',
      resourceType: 'FinanceProviderIntent',
      resourceId: row.id,
    });
    return true;
  });
}

/**
 * Release a reservation that was never dispatched (authority revoked before
 * any provider contact). Only a never-dispatched reservation can be released
 * here; a dispatched one waits for authoritative evidence.
 */
export async function releaseUndispatched(
  prisma: PrismaService,
  row: ProviderIntentRow,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const released = await tx.provider_intents.updateMany({
      where: {
        id: row.id,
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        state: 'reserved',
        dispatched_at: null,
      },
      data: {
        state: 'failed',
        version: { increment: 1 },
        updated_at: new Date(),
      },
    });
    if (released.count !== 1) return;
    await writeProviderAudit(tx, {
      tenantId: row.tenant_id,
      organizationId: row.organization_id,
      actorId,
      action: 'payment.intent.failed',
      resourceType: 'FinanceProviderIntent',
      resourceId: row.id,
      reasonClass: 'authority_revoked_before_dispatch',
    });
  });
}

/** Call the adapter once with server-derived fields; any error is `unknown`. */
export async function callAdapterOnce(
  adapter: ProviderAdapter,
  admission: ProviderOperationAdmission,
  row: ProviderIntentRow,
): Promise<Outcome> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<Outcome>((resolve) => {
    timer = setTimeout(
      () => resolve({ kind: 'unknown' }),
      PROVIDER_CALL_TIMEOUT_MS,
    );
  });
  try {
    const call = adapter
      .initiate({
        admission,
        effect_id: row.effect_id,
        amount: row.reserved_amount.toFixed(2),
        currency: row.currency,
      })
      .then((o): Outcome => o)
      .catch((): Outcome => ({ kind: 'unknown' }));
    return await Promise.race([call, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Record the adapter outcome without ever labelling success. `accepted` only
 * binds the provider reference; `rejected_no_effect` fails and releases an
 * intent no evidence has settled; `unknown` changes nothing (indeterminate).
 */
export async function recordDispatchOutcome(
  prisma: PrismaService,
  row: ProviderIntentRow,
  actorId: string,
  outcome: Outcome,
): Promise<void> {
  const scope = {
    id: row.id,
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
  };
  if (outcome.kind === 'accepted') {
    await prisma.provider_intents.updateMany({
      where: { ...scope, provider_reference: null, state: { not: 'failed' } },
      data: {
        provider_reference: outcome.provider_reference,
        updated_at: new Date(),
      },
    });
    return;
  }
  if (outcome.kind !== 'rejected_no_effect') return;
  await prisma.$transaction(async (tx) => {
    // A recorded success contradicts "no effect": keep it indeterminate and
    // visibly disputed instead of releasing the reservation.
    const success = await tx.provider_evidence.count({
      where: {
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        provider_intent_id: row.id,
        kind: 'succeeded',
      },
    });
    if (success > 0) {
      await tx.provider_intents.updateMany({
        where: { ...scope, state: 'indeterminate' },
        data: {
          evidence_conflict: 'contradictory_evidence',
          updated_at: new Date(),
        },
      });
      return;
    }
    const failed = await tx.provider_intents.updateMany({
      where: { ...scope, state: 'indeterminate', evidence_conflict: null },
      data: {
        state: 'failed',
        version: { increment: 1 },
        updated_at: new Date(),
      },
    });
    if (failed.count !== 1) return;
    await writeProviderAudit(tx, {
      tenantId: row.tenant_id,
      organizationId: row.organization_id,
      actorId,
      action: 'payment.intent.failed',
      resourceType: 'FinanceProviderIntent',
      resourceId: row.id,
      reasonClass: 'provider_rejected_no_effect',
    });
  });
}
