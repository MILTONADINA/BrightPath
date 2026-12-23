import type {
  CountSnapshot,
  PriceSnapshot,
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
export function assertPayment(
  period: BillingPeriod,
  link: RenewalLink,
  payment: VerifiedPayment | null,
): asserts payment is VerifiedPayment {
  const { scope, price, amountMinor } = period.snapshot;
  if (
    !payment ||
    payment.tenantId !== scope.tenantId ||
    payment.schoolId !== scope.schoolId ||
    payment.subscriptionId !== scope.subscriptionId ||
    payment.periodId !== period.id ||
    payment.effectId !== link.effectId ||
    payment.amountMinor !== amountMinor ||
    payment.currency !== price.currency ||
    !payment.evidenceRef ||
    !payment.providerRef
  )
    refuse('BILLING_PAYMENT_UNVERIFIED');
}
