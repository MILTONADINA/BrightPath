import {
  formatExactMoneyMinorUnits,
  signedMoneyMinorUnits,
} from "@/lib/exact-money";
import type { FeeStats } from "./types";
import { isWireCurrency, isWireRecord } from "./wire-response-validation";

interface FeeStatsWireResponse {
  currency: string | null;
  totalInvoiced: string;
  totalCollected: string;
  totalPending: string;
  totalInvoices: number; // justified: invoice row count, not a monetary invoice total.
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
}

function isNonNegativeCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

function canonicalMoneyMinor(value: unknown): bigint | null {
  if (typeof value !== "string") return null;
  const minor = signedMoneyMinorUnits(value);
  if (minor === null || minor < 0n) return null;
  return formatExactMoneyMinorUnits(minor) === value ? minor : null;
}

function validatedFeeStats(value: unknown) {
  if (!isWireRecord(value)) {
    throw new Error("Fee statistics response is incomplete or inconsistent");
  }

  const invoiced = canonicalMoneyMinor(value.totalInvoiced);
  const collected = canonicalMoneyMinor(value.totalCollected);
  const pending = canonicalMoneyMinor(value.totalPending);
  const totalInvoices = value.totalInvoices;
  const paidCount = value.paidCount;
  const pendingCount = value.pendingCount;
  const overdueCount = value.overdueCount;
  const currencyValid = value.currency === null || isWireCurrency(value.currency);
  if (
    invoiced === null ||
    collected === null ||
    pending === null ||
    !isNonNegativeCount(totalInvoices) ||
    !isNonNegativeCount(paidCount) ||
    !isNonNegativeCount(pendingCount) ||
    !isNonNegativeCount(overdueCount) ||
    !currencyValid
  ) {
    throw new Error("Fee statistics response is incomplete or inconsistent");
  }

  const countsReconcile =
    totalInvoices === paidCount + pendingCount + overdueCount;
  const moneyReconciles = collected <= invoiced && invoiced - collected === pending;
  const isEmpty =
    invoiced === 0n &&
    collected === 0n &&
    pending === 0n &&
    totalInvoices === 0;
  if (!countsReconcile || !moneyReconciles || (value.currency === null && !isEmpty)) {
    throw new Error("Fee statistics response is incomplete or inconsistent");
  }
  return { collected, invoiced, pending, value };
}

/**
 * /finance/stats is one internally reconciled ledger snapshot. A successful
 * response with missing fields or contradictory totals is unavailable data,
 * never a zero-valued ledger.
 */
export function assertFeeStatsResponse(
  value: unknown,
): asserts value is FeeStatsWireResponse {
  validatedFeeStats(value);
}

export function mapFeeStatsResponse(
  value: unknown,
): FeeStats {
  const validated = validatedFeeStats(value);
  const { collected, invoiced } = validated;
  const response = validated.value;
  const collectionRate =
    invoiced === 0n
      ? 0
      : Number((collected * 100n + invoiced / 2n) / invoiced); // justified: reconciled bigint money ends here as a bounded whole-percent UI metric
  return {
    currency: response.currency as string | null,
    totalInvoiced: formatExactMoneyMinorUnits(invoiced),
    totalCollected: formatExactMoneyMinorUnits(collected),
    totalOutstanding: formatExactMoneyMinorUnits(validated.pending),
    collectionRate,
    invoiceCount: response.totalInvoices as number,
    paidInvoices: response.paidCount as number,
    pendingInvoices: response.pendingCount as number,
    overdueInvoices: response.overdueCount as number,
  };
}
