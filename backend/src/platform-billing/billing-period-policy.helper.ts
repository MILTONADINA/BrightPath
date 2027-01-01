import type {
  BillingQuote,
  CountSnapshot,
  PriceSnapshot,
  Proration,
  RenewalLink,
  BillingPeriod,
  VerifiedPayment,
} from './billing-period.types';
import { refuse } from './billing-period.types';
import { fromMinorUnits } from '../finance-adjustments/finance-adjustments-money.helper';

export function instant(value: string): Date {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value)
    refuse('BILLING_INVALID_INSTANT');
  return date;
}
export function amountMinor(
  price: PriceSnapshot,
  learners: CountSnapshot,
  cutoff: string,
): string {
  if (
    !Number.isSafeInteger(learners.count) ||
    learners.count < 0 ||
    learners.cutoff !== cutoff ||
    !learners.sourceVersion ||
    !learners.evidenceRef
  )
    refuse('BILLING_COUNT_UNVERIFIABLE');
  if (
    !price.version ||
    !price.regionVersion ||
    !price.region ||
    !/^[A-Z]{2}$/.test(price.country) ||
    !['KES', 'USD'].includes(price.currency) ||
    !['term', 'month'].includes(price.cadence) ||
    !/^[0-9]{1,15}$/.test(price.rateMinor) ||
    !/^[0-9]{1,15}$/.test(price.minimumMinor) ||
    price.tax.status !== 'undetermined' ||
    price.tax.rate !== null ||
    instant(price.effectiveAt) > instant(cutoff)
  )
    refuse('BILLING_PRICE_UNVERIFIABLE');
  const total = BigInt(price.rateMinor) * BigInt(learners.count);
  const amount =
    total > BigInt(price.minimumMinor) ? total : BigInt(price.minimumMinor);
  if (amount <= 0n || amount > 999999999999999n)
    refuse('BILLING_AMOUNT_OUT_OF_RANGE');
  return amount.toString();
}
const DAY_MS = 86400000;
/** PBR-1. Days are 24 hours counted back from the term end, a part day counting
 * whole; the amount is rounded to the nearest minor unit, a half going up.
 */
export function proRata(
  termAmountMinor: string,
  termStartsAt: string,
  startsAt: string,
  endsAt: string,
): { amountMinor: string; proration: Proration } {
  const daysToEnd = (from: string) =>
    Math.ceil((instant(endsAt).getTime() - instant(from).getTime()) / DAY_MS);
  const billedDays = daysToEnd(startsAt);
  const termDays = daysToEnd(termStartsAt);
  const amount =
    (2n * BigInt(termAmountMinor) * BigInt(billedDays) + BigInt(termDays)) /
    (2n * BigInt(termDays));
  if (amount <= 0n) refuse('BILLING_AMOUNT_OUT_OF_RANGE');
  return {
    amountMinor: amount.toString(),
    proration: { termStartsAt, billedDays, termDays, termAmountMinor },
  };
}
/** `day` is the anchor the schedule returns to after a shorter month. */
export function nextMonth(start: string, day?: number): string {
  const date = instant(start);
  const anchor = day ?? date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + 1);
  const lastDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  date.setUTCDate(Math.min(anchor, lastDay));
  return date.toISOString();
}
export function decimalAmount(minor: string, currency: string): string {
  return fromMinorUnits(BigInt(minor), currency);
}
/** The fields a verified charge must match, whatever it was made against. */
function matches(
  payment: VerifiedPayment | null,
  id: string,
  effectId: string,
  figures: BillingQuote['snapshot'],
): payment is VerifiedPayment {
  const { scope, price, amountMinor } = figures;
  return (
    !!payment &&
    payment.tenantId === scope.tenantId &&
    payment.schoolId === scope.schoolId &&
    payment.subscriptionId === scope.subscriptionId &&
    payment.periodId === id &&
    payment.effectId === effectId &&
    payment.amountMinor === amountMinor &&
    payment.currency === price.currency &&
    !!payment.evidenceRef &&
    !!payment.providerRef
  );
}
export function assertPayment(
  period: BillingPeriod,
  link: RenewalLink,
  payment: VerifiedPayment | null,
): asserts payment is VerifiedPayment {
  if (!matches(payment, period.id, link.effectId, period.snapshot))
    refuse('BILLING_PAYMENT_UNVERIFIED');
}
export function assertQuotePayment(
  quote: BillingQuote,
  payment: VerifiedPayment | null,
): asserts payment is VerifiedPayment {
  if (!matches(payment, quote.id, quote.effectId, quote.snapshot))
    refuse('BILLING_PAYMENT_UNVERIFIED');
}
