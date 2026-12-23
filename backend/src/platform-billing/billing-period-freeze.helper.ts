import type { BillingSql } from './billing-database';
import type {
  ActiveStudentCountPort,
  BillingPricePort,
  InvoiceNumberPort,
} from './billing-period.ports';
import type { BillingPeriod, SchoolBillingScope } from './billing-period.types';
import { refuse } from './billing-period.types';
import {
  amountMinor,
  decimalAmount,
  instant,
  nextMonth,
} from './billing-period-policy.helper';
import { evaluateRenewalRequest } from '../common/graph-workflow-account-release-recovery-policy-helper';
import { BillingPeriodStore } from './billing-period.store';

export interface FreezePorts {
  counts: ActiveStudentCountPort;
  prices: BillingPricePort;
  numbers: InvoiceNumberPort;
}
/** One transaction: returns the period already frozen for this start, or freezes it.
 * `early` is the trial's pay-early path: the only way to freeze a period before its start.
 */
export async function freezePeriod(
  sql: BillingSql,
  scope: SchoolBillingScope,
  ports: FreezePorts,
  expectedStart: string,
  early: boolean,
): Promise<BillingPeriod> {
  const store = new BillingPeriodStore(sql, scope);
  const now = await store.lock();
  const periods = await store.periods();
  const existing = periods.find((p) => p.snapshot.startsAt === expectedStart);
  if (existing) return existing;
  const previous = periods.at(-1);
  if (expectedStart !== (previous?.snapshot.endsAt ?? scope.firstStartsAt))
    refuse('BILLING_PERIOD_NOT_NEXT');
  const started = instant(expectedStart) <= now;
  if (!early && !started) refuse('BILLING_PERIOD_NOT_DUE');
  if (early && started) refuse('BILLING_TRIAL_ENDED');
  if (
    previous &&
    !(await store.events()).some(
      (e) => e.period_id === previous.id && e.kind === 'renewal_linked',
    )
  )
    refuse('BILLING_PREVIOUS_RENEWAL_PENDING');
  const price = await ports.prices.at(scope.country, expectedStart);
  if (price.country !== scope.country) refuse('BILLING_COUNTRY_MISMATCH');
  const learners = await ports.counts.count(scope, expectedStart);
  const amount = amountMinor(price, learners, expectedStart);
  const calendar =
    price.cadence === 'term' ? await store.calendar(expectedStart, now) : null;
  const anchor = instant(periods[0]?.snapshot.startsAt ?? scope.firstStartsAt);
  const endsAt =
    calendar?.endsAt ?? nextMonth(expectedStart, anchor.getUTCDate());
  // Never number or invoice a term that canonical renewal would refuse.
  const facts = await store.renewalFacts();
  const [refusal] = evaluateRenewalRequest({
    status: facts.status,
    cancelAtPeriodEnd: facts.cancel_at_period_end === true,
    previousEnd: facts.term_end ?? facts.current_period_end,
    startsAt: instant(expectedStart),
    endsAt: instant(endsAt),
    amount: decimalAmount(amount, price.currency),
  });
  if (refusal) refuse(`BILLING_RENEWAL_${refusal}`);
  const allocated = await sql.query<{ id: string }>(
    'SELECT gen_random_uuid() AS id',
  );
  const id = allocated.rows[0].id;
  const invoice = await ports.numbers.reserve(id);
  if (!invoice.number || !invoice.practiceOnly)
    refuse('BILLING_LEGAL_SERIES_UNAPPROVED');
  const terms = await sql.query<{ term_no: number }>(
    `SELECT COALESCE(MAX(term_no),0)+1 AS term_no FROM public.subscription_terms
     WHERE tenant_id=$1 AND subscription_id=$2`,
    [scope.tenantId, scope.subscriptionId],
  );
  const frozen: BillingPeriod = {
    id,
    snapshot: {
      scope,
      price,
      // A count taken before the period starts says when it was taken.
      learners: early
        ? { ...learners, countedAt: now.toISOString() }
        : learners,
      startsAt: expectedStart,
      endsAt,
      calendarVersion: calendar?.version ?? null,
      amountMinor: amount,
      invoiceNumber: invoice.number,
      practiceOnly: invoice.practiceOnly,
      termNo: terms.rows[0].term_no,
    },
  };
  await store.insert(frozen);
  return frozen;
}
