import type { BillingDatabase } from './billing-database';
import type { BillingLifecyclePort } from './billing-period.ports';
import type {
  BillingPeriod,
  RenewalLink,
  SchoolBillingScope,
  VerifiedPayment,
} from './billing-period.types';
import { refuse } from './billing-period.types';
import { BillingPeriodStore } from './billing-period.store';

/** One verified charge against one period: it pays the period once, and any
 * other charge is kept as excess. Money already taken is never discarded.
 */
export async function applyVerifiedPayment(
  db: BillingDatabase,
  scope: SchoolBillingScope,
  lifecycle: BillingLifecyclePort,
  period: BillingPeriod,
  link: RenewalLink,
  payment: VerifiedPayment,
): Promise<void> {
  const another = await db.transaction(async (sql) => {
    const store = new BillingPeriodStore(sql, scope);
    await store.lock(false);
    const paid = (await store.events()).filter((e) => e.kind === 'paid');
    const usedBy = paid
      .filter((e) => e.payload.providerRef === payment.providerRef)
      .map((e) => e.period_id)
      .concat(await store.excessPeriods(payment.providerRef));
    if (usedBy.some((id) => id !== period.id))
      refuse('BILLING_PROVIDER_REF_REUSED');
    const settled = paid.find((e) => e.period_id === period.id);
    return !!settled && settled.payload.providerRef !== payment.providerRef;
  });
  // No database lock is held while canonical collection runs.
  const held = another
    ? undefined
    : await lifecycle.reconcile(period, link, payment);
  const settles = await db.transaction(async (sql) => {
    const store = new BillingPeriodStore(sql, scope);
    await store.lock(false);
    // A settlement that names no charge cannot choose between two charges
    // applied at once, so the record read under this lock does.
    const prior = (await store.events()).find(
      (e) => e.kind === 'paid' && e.period_id === period.id,
    );
    const pays =
      (held === null || held === payment.providerRef) &&
      (!prior || prior.payload.providerRef === payment.providerRef);
    if (pays)
      await store.event(period.id, 'paid', {
        evidenceRef: payment.evidenceRef,
        providerRef: payment.providerRef,
        ...(held === null ? { canonicalRef: 'unrecorded' } : {}),
      });
    else await store.recordExcess(period.id, payment);
    return pays;
  });
  // Thrown after the commit, so that the excess record stays.
  if (!settles) refuse('BILLING_EXCESS_CHARGE');
}
