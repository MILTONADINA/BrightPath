import { Prisma } from '@prisma/client';
import { mixesCurrencies, switchedOn } from './offer-currency.helper';
import { writeLifecycleAudit } from './tenancy-lifecycle-intent.helper';

/**
 * J111: the one currency of a contract, asked again in the settlement
 * transaction before the terms become active. Each switched feature is locked
 * as its publication locks it, so none is repriced between this answer and the
 * commit. Returns what to answer instead of settling, or null to settle.
 */
export async function holdPaidTerms(
  tx: Prisma.TransactionClient,
  tenantId: string,
  terms: { id: string; offer_id: string },
  next: 'active' | 'refused',
  now: Date,
): Promise<'held' | 'ignored' | null> {
  const row = await tx.tenant_subscription_terms.findFirst({
    where: { id: terms.id, tenant_id: tenantId, state: 'pending_evidence' },
    select: { held_reason: true },
  });
  if (!row) return 'ignored';
  // A payment already seen is never discarded by a later refusal.
  if (row.held_reason && next === 'refused') return 'ignored';
  if (next === 'refused') return null;
  const offer = await tx.commercial_offers.findUnique({
    where: { id: terms.offer_id, eligible_tenant_id: tenantId },
  });
  if (!offer) return null;
  for (const key of switchedOn(offer.entitlements).sort())
    await tx.$executeRaw(Prisma.sql`
      SELECT pg_advisory_xact_lock(hashtextextended(${`feature:${key}`}, 0))`);
  if (!(await mixesCurrencies(tx, offer))) return null;
  if (row.held_reason) return 'held';
  await tx.tenant_subscription_terms.updateMany({
    where: { id: terms.id, tenant_id: tenantId, state: 'pending_evidence' },
    data: { held_reason: 'CURRENCY_MIXED', paid_evidence_at: now },
  });
  await writeLifecycleAudit(tx, {
    tenantId,
    actorUserId: null,
    action: 'SAAS_ACTIVATE_HELD',
    resourceType: 'tenant_subscription_terms',
    resourceId: terms.id,
    changes: { state: 'pending_evidence', reason: 'CURRENCY_MIXED' },
  });
  return 'held';
}
