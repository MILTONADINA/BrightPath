/** Shared numeric coercion/rounding helpers + raw-row types for finance analytics. */
export const n = (v: unknown): number => Number(v ?? 0);
export const round2 = (v: number): number => Math.round(v * 100) / 100;
export const pct = (num: number, den: number): number =>
  den ? Math.round((num / den) * 10000) / 100 : 0;

export type MonthRow = {
  month: string;
  revenue: unknown;
  invoice_count: number;
  paid_count: number;
};
export type AvgRow = {
  average_amount: unknown;
  median_amount: unknown;
  total_invoices: number;
};
export type Breakdown = Array<{
  method: string;
  amount: number; // justified: aggregated analytics output (already summed Decimal -> number for charting); not a stored monetary field
  count: number;
}>;
