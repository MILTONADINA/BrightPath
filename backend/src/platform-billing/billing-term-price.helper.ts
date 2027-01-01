import type { BillingSql } from './billing-database';
import type {
  ActiveStudentCountPort,
  BillingPricePort,
  InvoiceNumberPort,
} from './billing-period.ports';
import type {
  BillingPeriod,
  SchoolBillingScope,
  TermFigures,
} from './billing-period.types';
import { refuse } from './billing-period.types';
import {
  amountMinor,
  decimalAmount,
  instant,
  nextMonth,
  proRata,
} from './billing-period-policy.helper';
import { evaluateRenewalRequest } from '../common/graph-workflow-account-release-recovery-policy-helper';
import { BillingPeriodStore } from './billing-period.store';

export interface PricingPorts {
  counts: ActiveStudentCountPort;
  prices: BillingPricePort;
}

/** Never quote, number or invoice a term that canonical renewal would refuse. */
export async function assertRenewable(
  store: BillingPeriodStore,
  figures: TermFigures,
): Promise<void> {
  const facts = await store.renewalFacts();
  const [refusal] = evaluateRenewalRequest({
    status: facts.status,
    cancelAtPeriodEnd: facts.cancel_at_period_end === true,
    previousEnd: facts.term_end ?? facts.current_period_end,
    startsAt: instant(figures.startsAt),
    endsAt: instant(figures.endsAt),
    amount: decimalAmount(figures.amountMinor, figures.price.currency),
  });
  if (refusal) refuse(`BILLING_RENEWAL_${refusal}`);
}

/** What the period starting at `startsAt` costs now. Writes nothing. */
export async function priceTerm(
  sql: BillingSql,
  scope: SchoolBillingScope,
  ports: PricingPorts,
  startsAt: string,
  now: Date,
  anchorStartsAt: string,
): Promise<TermFigures> {
  const store = new BillingPeriodStore(sql, scope);
  const price = await ports.prices.at(scope.country, startsAt);
  if (price.country !== scope.country) refuse('BILLING_COUNTRY_MISMATCH');
  const learners = await ports.counts.count(scope, startsAt, sql);
  const figures: TermFigures = {
    scope,
    price,
    learners,
    startsAt,
    endsAt: nextMonth(startsAt, instant(anchorStartsAt).getUTCDate()),
    calendarVersion: null,
    amountMinor: amountMinor(price, learners, startsAt),
  };
  if (price.cadence === 'term') {
    // Only a trial may end inside a term; any other start must open one.
    const term =
      scope.trialEndsAt === startsAt
        ? await store.termContaining(startsAt, now)
        : { startsAt, ...(await store.calendar(startsAt, now)) };
    figures.endsAt = term.endsAt;
    figures.calendarVersion = term.version;
    if (term.startsAt !== startsAt)
      Object.assign(
        figures,
        proRata(figures.amountMinor, term.startsAt, startsAt, term.endsAt),
      );
  }
  await assertRenewable(store, figures);
  return figures;
}

/** Numbers and stores the immutable period; the caller holds the lock. */
export async function storePeriod(
  sql: BillingSql,
  scope: SchoolBillingScope,
  numbers: InvoiceNumberPort,
  id: string,
  figures: TermFigures,
): Promise<BillingPeriod> {
  const invoice = await numbers.reserve(id);
  if (!invoice.number || !invoice.practiceOnly)
    refuse('BILLING_LEGAL_SERIES_UNAPPROVED');
  const terms = await sql.query<{ term_no: number }>(
    `SELECT COALESCE(MAX(term_no),0)+1 AS term_no FROM public.subscription_terms
     WHERE tenant_id=$1 AND subscription_id=$2`,
    [scope.tenantId, scope.subscriptionId],
  );
  const period: BillingPeriod = {
    id,
    snapshot: {
      ...figures,
      invoiceNumber: invoice.number,
      practiceOnly: invoice.practiceOnly,
      termNo: terms.rows[0].term_no,
    },
  };
  await new BillingPeriodStore(sql, scope).insert(period);
  return period;
}
