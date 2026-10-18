import {
  compareExactMoney,
  exactMoneyRatioPercent,
  formatExactMoneyMinorUnits,
  signedMoneyMinorUnits,
  subtractExactMoney,
} from '@/lib/exact-money';
import {
  isWireCurrency,
  isWireNonNegativeInteger,
  isWireRecord,
  isWireString,
} from './wire-response-validation';

const FIXED_MONEY = /^-?(?:0|[1-9]\d*)\.\d{2}$/;
const NON_NEGATIVE_FIXED_MONEY = /^(?:0|[1-9]\d*)\.\d{2}$/;
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

function isMoney(value: unknown, nonNegative = false): value is string {
  return (
    typeof value === 'string' &&
    (nonNegative ? NON_NEGATIVE_FIXED_MONEY : FIXED_MONEY).test(value) &&
    signedMoneyMinorUnits(value) !== null
  );
}

function isCurrencyOrNull(value: unknown): value is string | null {
  return value === null || isWireCurrency(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isZeroMoney(value: unknown): boolean {
  return compareExactMoney(value, '0.00') === 0;
}

function exactRate(
  numerator: string,
  denominatorMinor: bigint,
): number | null {
  return denominatorMinor === 0n
    ? 0
    : exactMoneyRatioPercent(
        numerator,
        formatExactMoneyMinorUnits(denominatorMinor),
      );
}

export function assertPaymentAnalyticsResponse(value: unknown): void {
  if (!isWireRecord(value) || !Array.isArray(value.payment_method_breakdown)) {
    throw new Error('Invalid payment analytics response');
  }
  const rows = value.payment_method_breakdown;
  const methods = new Set<string>();
  const rowsValid = rows.every((row) => {
    if (
      !isWireRecord(row) ||
      !isWireString(row.method) ||
      methods.has(row.method) ||
      !isMoney(row.amount, true) ||
      !isWireNonNegativeInteger(row.count)
    ) {
      return false;
    }
    methods.add(row.method);
    return true;
  });
  if (
    !isCurrencyOrNull(value.currency) ||
    !isMoney(value.total_collected, true) ||
    !isMoney(value.total_pending, true) ||
    !isMoney(value.total_overdue, true) ||
    !isFiniteNumber(value.collection_rate) ||
    value.collection_rate < 0 ||
    value.collection_rate > 100 ||
    !isFiniteNumber(value.avg_payment_time_days) ||
    !rowsValid
  ) {
    throw new Error('Invalid payment analytics response');
  }
  const collected = signedMoneyMinorUnits(value.total_collected)!;
  const pending = signedMoneyMinorUnits(value.total_pending)!;
  const methodTotal = rows.reduce(
    (sum, row) => sum + signedMoneyMinorUnits((row as { amount: string }).amount)!,
    0n,
  );
  const expectedRate = exactRate(value.total_collected, collected + pending);
  const noAuthorityCarriesNoData =
    value.currency !== null ||
    (isZeroMoney(value.total_collected) &&
      isZeroMoney(value.total_pending) &&
      isZeroMoney(value.total_overdue) &&
      rows.length === 0);
  if (
    methodTotal !== collected ||
    compareExactMoney(value.total_overdue, value.total_pending) === 1 ||
    expectedRate === null ||
    value.collection_rate !== expectedRate ||
    !noAuthorityCarriesNoData
  ) {
    throw new Error('Invalid payment analytics response');
  }
}

export function assertMrrResponse(value: unknown): void {
  if (
    !isWireRecord(value) ||
    !isCurrencyOrNull(value.currency) ||
    !isMoney(value.current_mrr) ||
    !isMoney(value.previous_mrr) ||
    !isFiniteNumber(value.growth_percentage)
  ) {
    throw new Error('Invalid MRR response');
  }
  const delta = subtractExactMoney(value.current_mrr, value.previous_mrr);
  const previous = signedMoneyMinorUnits(value.previous_mrr)!;
  const expectedGrowth =
    delta === null ? null : exactRate(delta, previous);
  if (
    expectedGrowth === null ||
    value.growth_percentage !== expectedGrowth ||
    (value.currency === null &&
      (!isZeroMoney(value.current_mrr) || !isZeroMoney(value.previous_mrr)))
  ) {
    throw new Error('Invalid MRR response');
  }
}

export function assertMonthlyRevenueResponse(value: unknown): void {
  if (!Array.isArray(value) || value.length > 12) {
    throw new Error('Invalid monthly revenue response');
  }
  let previousMonth = '';
  let currency: string | undefined;
  for (const row of value) {
    if (
      !isWireRecord(row) ||
      typeof row.month !== 'string' ||
      !MONTH.test(row.month) ||
      row.month <= previousMonth ||
      !isWireCurrency(row.currency) ||
      (currency !== undefined && row.currency !== currency) ||
      !isMoney(row.revenue) ||
      !isWireNonNegativeInteger(row.invoice_count) ||
      !isWireNonNegativeInteger(row.paid_count) ||
      row.invoice_count > row.paid_count
    ) {
      throw new Error('Invalid monthly revenue response');
    }
    previousMonth = row.month;
    currency = row.currency;
  }
}

export function assertAverageInvoiceResponse(value: unknown): void {
  if (
    !isWireRecord(value) ||
    !isCurrencyOrNull(value.currency) ||
    !isMoney(value.average_amount, true) ||
    !isMoney(value.median_amount, true) ||
    !isWireNonNegativeInteger(value.total_invoices) ||
    (value.total_invoices === 0 &&
      (!isZeroMoney(value.average_amount) || !isZeroMoney(value.median_amount))) ||
    (value.currency === null &&
      (value.total_invoices !== 0 ||
        !isZeroMoney(value.average_amount) ||
        !isZeroMoney(value.median_amount)))
  ) {
    throw new Error('Invalid average invoice response');
  }
}

export function assertCollectionRateResponse(value: unknown): void {
  if (
    !isWireRecord(value) ||
    !isCurrencyOrNull(value.currency) ||
    !isMoney(value.total_invoiced, true) ||
    !isMoney(value.total_collected, true) ||
    !isFiniteNumber(value.collection_rate) ||
    value.collection_rate < 0 ||
    value.collection_rate > 100
  ) {
    throw new Error('Invalid collection rate response');
  }
  const invoiced = signedMoneyMinorUnits(value.total_invoiced)!;
  const expected = exactRate(value.total_collected, invoiced);
  if (
    compareExactMoney(value.total_collected, value.total_invoiced) === 1 ||
    expected === null ||
    value.collection_rate !== expected ||
    (value.currency === null &&
      (!isZeroMoney(value.total_invoiced) ||
        !isZeroMoney(value.total_collected) ||
        value.collection_rate !== 0))
  ) {
    throw new Error('Invalid collection rate response');
  }
}

export function assertPaymentMethodDistributionResponse(value: unknown): void {
  if (!Array.isArray(value)) {
    throw new Error('Invalid payment method distribution response');
  }
  const methods = new Set<string | null>();
  let currency: string | undefined;
  let total = 0n;
  for (const row of value) {
    if (
      !isWireRecord(row) ||
      !(row.method === null || isWireString(row.method)) ||
      methods.has(row.method as string | null) ||
      !isWireCurrency(row.currency) ||
      (currency !== undefined && row.currency !== currency) ||
      !isWireNonNegativeInteger(row.count) ||
      row.count === 0 ||
      !isMoney(row.total_amount, true) ||
      !isFiniteNumber(row.percentage) ||
      row.percentage < 0 ||
      row.percentage > 100
    ) {
      throw new Error('Invalid payment method distribution response');
    }
    methods.add(row.method as string | null);
    currency = row.currency;
    total += signedMoneyMinorUnits(row.total_amount)!;
  }
  for (const row of value) {
    const record = row as { total_amount: string; percentage: number };
    if (record.percentage !== exactRate(record.total_amount, total)) {
      throw new Error('Invalid payment method distribution response');
    }
  }
}

export function assertFinanceSummaryResponse(value: unknown): void {
  if (
    !isWireRecord(value) ||
    !isCurrencyOrNull(value.currency) ||
    !isMoney(value.totalRevenue, true) ||
    !isMoney(value.totalPending, true) ||
    !isMoney(value.totalOutstanding, true) ||
    !isWireNonNegativeInteger(value.paidCount) ||
    !isWireNonNegativeInteger(value.pendingCount) ||
    !isWireNonNegativeInteger(value.overdueCount) ||
    compareExactMoney(value.totalPending, value.totalOutstanding) !== 0 ||
    (value.currency === null &&
      (!isZeroMoney(value.totalRevenue) ||
        !isZeroMoney(value.totalPending) ||
        value.paidCount !== 0 ||
        value.pendingCount !== 0 ||
        value.overdueCount !== 0))
  ) {
    throw new Error('Invalid finance summary response');
  }
}
