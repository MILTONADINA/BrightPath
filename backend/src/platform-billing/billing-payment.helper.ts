import type { BillingDatabase } from './billing-database';
import type { BillingLifecyclePort } from './billing-period.ports';
import type {
  BillingPeriod,
  ChargeIdentity,
  RenewalLink,
  SchoolBillingScope,
  VerifiedPayment,
} from './billing-period.types';
import { refuse } from './billing-period.types';
import { BillingPeriodStore } from './billing-period.store';
import { BillingQuoteStore } from './billing-quote.store';
import { sameCharge } from './billing-charge.helper';

/** A charge already used for, or received for, another window is refused. */
export async function assertRefUnused(
  store: BillingPeriodStore,
  charge: ChargeIdentity,
  startsAt: string,
): Promise<void> {
  const used = (await store.events())
    .filter((e) => e.kind === 'paid' && sameCharge(e.payload, charge))
    .map((e) => e.period_id)
    .concat(await store.excessPeriods(charge));
  const periods = await store.periods();
  const quotes = new BillingQuoteStore(store.sql, store.scope);
  const quoteId = await quotes.chargedQuote(charge);
  const quoted = quoteId
    ? (await quotes.all()).find((q) => q.id === quoteId)
    : undefined;
  const windows = used.map(
    (id) => periods.find((p) => p.id === id)?.snapshot.startsAt,
  );
  if (quoted) windows.push(quoted.snapshot.startsAt);
  if (
    (await store.heldByAnotherSchool(charge)) ||
    windows.some((window) => window !== startsAt)
  )
    refuse('BILLING_PROVIDER_REF_REUSED');
}

/** PBR-5: a payment for a current or coming period, made while the period that
 * followed the trial is unpaid, ends the lapse. Only the first one does.
 */
async function endsTrialLapse(
  store: BillingPeriodStore,
  period: BillingPeriod,
  now: Date,
): Promise<boolean> {
  const [opening] = await store.periods();
  if (!opening?.snapshot.scope.trialEndsAt || opening.id === period.id)
    return false;
  const settled = (await store.events()).filter((e) => e.kind === 'paid');
  if (settled.some((e) => e.period_id === opening.id)) return false;
  if (settled.some((e) => e.payload.endsTrialLapse)) return false;
  return new Date(period.snapshot.endsAt) > now;
}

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
    await assertRefUnused(store, payment, period.snapshot.startsAt);
    const settled = (await store.events()).find(
      (e) => e.kind === 'paid' && e.period_id === period.id,
    );
    return !!settled && !sameCharge(settled.payload, payment);
  });
  // No database lock is held while canonical collection runs.
  const held = another
    ? undefined
    : await lifecycle.reconcile(period, link, payment);
  const settles = await db.transaction(async (sql) => {
    const store = new BillingPeriodStore(sql, scope);
    const now = await store.lock(false);
    // A settlement that names no charge cannot choose between two charges
    // applied at once, so the record read under this lock does.
    const prior = (await store.events()).find(
      (e) => e.kind === 'paid' && e.period_id === period.id,
    );
    const pays =
      (held === null || held === payment.providerRef) &&
      (!prior || sameCharge(prior.payload, payment));
    if (pays)
      await store.event(period.id, 'paid', {
        evidenceRef: payment.evidenceRef,
        provider: payment.provider,
        merchantAccountId: payment.merchantAccountId,
        providerRef: payment.providerRef,
        ...(held === null ? { canonicalRef: 'unrecorded' } : {}),
        ...((await endsTrialLapse(store, period, now))
          ? { endsTrialLapse: 'yes' }
          : {}),
      });
    else await store.recordExcess(period.id, payment);
    return pays;
  });
  // Thrown after the commit, so that the excess record stays.
  if (!settles) refuse('BILLING_EXCESS_CHARGE');
}
