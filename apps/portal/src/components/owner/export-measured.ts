/**
 * Spreadsheet-cell formatting for owner-analytics metrics that may not have
 * been measured (INV-TRUTH-002).
 *
 * The exported workbook is the artefact that outlives the screen — it gets
 * mailed to boards and investors — so an unmeasured metric must say so in the
 * cell, and must never be silently folded into an average as a zero.
 */

import { formatCurrency } from "@/lib/utils";

export const NOT_MEASURED_CELL = "Not measured";

type Maybe = number | null | undefined;

const isMeasured = (v: Maybe): v is number => v != null && Number.isFinite(v);

/** A single metric cell: the figure, or an explicit "Not measured". */
export function measuredCell(value: Maybe, digits = 1): string {
  return isMeasured(value) ? value.toFixed(digits) : NOT_MEASURED_CELL;
}

/** A money cell — unreportable without its denomination. */
export function measuredMoneyCell(
  value: Maybe,
  currency: string | null | undefined,
): string {
  return isMeasured(value) && currency
    ? formatCurrency(value, currency)
    : NOT_MEASURED_CELL;
}

/** Mean over the rows that were actually measured; never over fabricated 0s. */
export function measuredAverage(
  values: Maybe[],
  digits = 1,
  suffix = "",
): string {
  const measured = values.filter(isMeasured);
  if (measured.length === 0) return NOT_MEASURED_CELL;
  const mean = measured.reduce((sum, v) => sum + v, 0) / measured.length;
  return `${mean.toFixed(digits)}${suffix}`;
}

/**
 * Total of the measured amounts — only when they all share one denomination.
 * Summing across currencies produces a figure in no currency at all.
 */
export function measuredMoneyTotal(
  rows: Array<{ amount: Maybe; currency: string | null | undefined }>,
): string {
  const measured = rows.filter(
    (r): r is { amount: number; currency: string } =>
      isMeasured(r.amount) && !!r.currency,
  );
  if (measured.length === 0) return NOT_MEASURED_CELL;
  const currencies = new Set(measured.map((r) => r.currency));
  if (currencies.size > 1) return "Mixed currencies — not totalled";
  const total = measured.reduce((sum, r) => sum + r.amount, 0);
  return formatCurrency(total, measured[0].currency);
}
