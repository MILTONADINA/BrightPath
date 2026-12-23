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
  const settles =
    !another &&
    (await lifecycle.reconcile(period, link, payment)) === payment.providerRef;
  await db.transaction(async (sql) => {
    const store = new BillingPeriodStore(sql, scope);
    await store.lock(false);
    if (settles)
      await store.event(period.id, 'paid', {
        evidenceRef: payment.evidenceRef,
        providerRef: payment.providerRef,
      });
    else await store.recordExcess(period.id, payment);
  });
  // Thrown after the commit, so that the excess record stays.
  if (!settles) refuse('BILLING_EXCESS_CHARGE');
}
