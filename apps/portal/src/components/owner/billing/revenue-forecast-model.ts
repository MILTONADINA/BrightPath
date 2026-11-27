import {
  exactMoneyDisplayNumber,
  exactMoneyMinorUnits,
  formatExactMoneyMinorUnits,
  InexactMoneyError,
} from '@/lib/exact-money';
import type { BillingInvoiceLike } from './billing-invoice-fields';
import { paidTimestamp } from './billing-invoice-fields';

const HISTORICAL_MONTHS = 6;
const FORECAST_MONTHS = 6;

interface ExactRatio {
  numerator: bigint;
  denominator: bigint;
}

export interface ExactRevenueForecastPoint {
  month: string;
  actual: string | null;
  forecast: string | null;
}

export interface RevenueForecastMetrics {
  nextMonth: string;
  next3Months: string;
  next6Months: string;
}

export interface RevenueForecastModel {
  points: ExactRevenueForecastPoint[];
  metrics: RevenueForecastMetrics;
}

export interface RevenueForecastChartPoint {
  month: string;
  chartActual: number | null;
  chartForecast: number | null;
}

function collectedMinorUnits(invoice: BillingInvoiceLike, index: number): bigint {
  const raw = invoice.status === 'paid'
    ? invoice.amount ?? invoice.total_amount
    : invoice.paid_amount ?? '0.00';
  if (typeof raw !== 'string') {
    throw new InexactMoneyError(`invoices[${index}].collected`);
  }
  const minor = exactMoneyMinorUnits(raw);
  if (minor === null) {
    throw new InexactMoneyError(`invoices[${index}].collected`);
  }
  return minor;
}

function sameMonth(timestamp: string | null | undefined, month: Date): boolean {
  const date = timestamp ? new Date(timestamp) : null;
  return !!date && !Number.isNaN(date.getTime()) &&
    date.getFullYear() === month.getFullYear() &&
    date.getMonth() === month.getMonth();
}

function growthRatio(actuals: readonly bigint[]): ExactRatio {
  const recent = actuals.slice(-3);
  const base = recent[0] ?? 0n;
  if (recent.length <= 1 || base <= 0n) {
    return { numerator: 1n, denominator: 20n };
  }
  const delta = recent[recent.length - 1] - base;
  if (delta * 2n > base) return { numerator: 1n, denominator: 2n };
  if (delta * 2n < -base) return { numerator: -1n, denominator: 2n };
  return { numerator: delta, denominator: base };
}

function roundedRatioProduct(minor: bigint, ratio: ExactRatio): bigint {
  const multiplier = ratio.denominator + ratio.numerator;
  const product = minor * multiplier;
  return (product + ratio.denominator / 2n) / ratio.denominator;
}

function sumMinor(values: readonly bigint[]): bigint {
  return values.reduce((total, value) => total + value, 0n);
}

export function buildRevenueForecastModel(
  invoices: readonly BillingInvoiceLike[],
  now = new Date(),
): RevenueForecastModel {
  const collected = invoices.map((invoice, index) => ({
    invoice,
    minor: collectedMinorUnits(invoice, index),
  }));
  const historicalMinor: bigint[] = [];
  const points: ExactRevenueForecastPoint[] = [];

  for (let offset = HISTORICAL_MONTHS - 1; offset >= 0; offset -= 1) {
    const month = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const actualMinor = sumMinor(
      collected
        .filter(({ invoice }) => sameMonth(paidTimestamp(invoice), month))
        .map(({ minor }) => minor),
    );
    historicalMinor.push(actualMinor);
    points.push({
      month: month.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      actual: formatExactMoneyMinorUnits(actualMinor),
      forecast: null,
    });
  }

  const growth = growthRatio(historicalMinor);
  const futureMinor: bigint[] = [];
  let previous = historicalMinor[historicalMinor.length - 1] ?? 0n;
  for (let offset = 1; offset <= FORECAST_MONTHS; offset += 1) {
    const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const forecast = roundedRatioProduct(previous, growth);
    futureMinor.push(forecast);
    points.push({
      month: month.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      actual: null,
      forecast: formatExactMoneyMinorUnits(forecast),
    });
    previous = forecast;
  }

  return {
    points,
    metrics: {
      nextMonth: formatExactMoneyMinorUnits(futureMinor[0] ?? 0n),
      next3Months: formatExactMoneyMinorUnits(sumMinor(futureMinor.slice(0, 3))),
      next6Months: formatExactMoneyMinorUnits(sumMinor(futureMinor)),
    },
  };
}

/** Recharts' final presentation boundary; exact forecast arithmetic is complete. */
export function projectRevenueForecastPoints(
  points: readonly ExactRevenueForecastPoint[],
): RevenueForecastChartPoint[] {
  return points.map((point) => ({
    month: point.month,
    chartActual: point.actual === null ? null : exactMoneyDisplayNumber(point.actual),
    chartForecast:
      point.forecast === null ? null : exactMoneyDisplayNumber(point.forecast),
  }));
}
