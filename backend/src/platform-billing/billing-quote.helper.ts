// Feature 93 PBR-2: preparing an early payment quotes it; paying locks it.
import type { BillingDatabase, BillingSql } from './billing-database';
import type {
  BillingLifecyclePort,
  InvoiceNumberPort,
} from './billing-period.ports';
import type {
  BillingPeriod,
  BillingQuote,
  RenewalLink,
  SchoolBillingScope,
  TermFigures,
  TrialOffer,
  VerifiedPayment,
} from './billing-period.types';
import { refuse } from './billing-period.types';
import { assertQuotePayment, instant } from './billing-period-policy.helper';
import { BillingPeriodStore } from './billing-period.store';
import { BillingQuoteStore } from './billing-quote.store';
import {
  applyVerifiedPayment,
  assertRefUnused,
} from './billing-payment.helper';
import {
  assertRenewable,
  priceTerm,
  storePeriod,
  type PricingPorts,
} from './billing-term-price.helper';

/** The figures a school would see; a change in any of them makes a new quote. */
const offered = (f: TermFigures): string =>
  JSON.stringify([
    f.scope.planVersion,
    f.price.version,
    f.price.regionVersion,
    f.price.currency,
    f.learners.count,
    f.amountMinor,
    f.startsAt,
    f.endsAt,
  ]);

/** One transaction: the period already open at the trial end, or a quote for it. */
export async function quoteTrial(
  sql: BillingSql,
  scope: SchoolBillingScope,
  ports: PricingPorts,
  startsAt: string,
): Promise<TrialOffer> {
  const store = new BillingPeriodStore(sql, scope);
  const now = await store.lock();
  const periods = await store.periods();
  const existing = periods.find((p) => p.snapshot.startsAt === startsAt);
  if (existing) return existing;
  if (periods.length) refuse('BILLING_PERIOD_NOT_NEXT');
  if (instant(startsAt) <= now) refuse('BILLING_TRIAL_ENDED');
  const figures = await priceTerm(sql, scope, ports, startsAt, now, startsAt);
  // A count taken before the period starts says when it was taken.
  figures.learners = { ...figures.learners, countedAt: now.toISOString() };
  const quotes = new BillingQuoteStore(sql, scope);
  const same = (await quotes.all()).find(
    (q) => offered(q.snapshot) === offered(figures),
  );
  return same ?? quotes.insert(figures);
}

export interface QuotePaymentPorts {
  db: BillingDatabase;
  numbers: InvoiceNumberPort;
  lifecycle: BillingLifecyclePort;
  link(period: BillingPeriod): Promise<RenewalLink>;
}

/** The charge is recorded first; then the quoted figures are locked into the
 * period, unless the period is already open with other figures.
 */
export async function applyQuotePayment(
  ports: QuotePaymentPorts,
  scope: SchoolBillingScope,
  quote: BillingQuote,
  payment: VerifiedPayment | null,
): Promise<void> {
  assertQuotePayment(quote, payment);
  const { startsAt } = quote.snapshot;
  await ports.db.transaction(async (sql) => {
    const store = new BillingPeriodStore(sql, scope);
    await store.lock(false);
    await assertRefUnused(store, payment.providerRef, startsAt);
    await new BillingQuoteStore(sql, scope).receive(quote.id, payment);
  });
  const period = await ports.db.transaction(async (sql) => {
    const store = new BillingPeriodStore(sql, scope);
    await store.lock(false);
    const open = (await store.periods()).find(
      (p) => p.snapshot.startsAt === startsAt,
    );
    if (open) return open;
    await assertRenewable(store, quote.snapshot);
    return storePeriod(sql, scope, ports.numbers, quote.id, quote.snapshot);
  });
  const link = await ports.link(period);
  if (
    period.snapshot.amountMinor !== payment.amountMinor ||
    period.snapshot.price.currency !== payment.currency
  ) {
    await ports.db.transaction(async (sql) => {
      const store = new BillingPeriodStore(sql, scope);
      await store.lock(false);
      await store.recordExcess(period.id, payment);
    });
    refuse('BILLING_EXCESS_CHARGE');
  }
  // The charge named the quote; canonical collection knows the period's intent.
  await applyVerifiedPayment(ports.db, scope, ports.lifecycle, period, link, {
    ...payment,
    periodId: period.id,
    effectId: link.effectId,
  });
}
