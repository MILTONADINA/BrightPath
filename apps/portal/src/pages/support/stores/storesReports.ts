/**
 * Stores inventory report generators.
 *
 * Builds CSV exports from data already loaded into the Stores Dashboard
 * (no extra backend round-trip needed). All string cells are run through
 * `neutralizeSpreadsheetValue` to block CSV formula injection (OWASP).
 */
import { format } from "date-fns";
import { downloadText } from "@/lib/utils/download";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import type { StoreItem, StoreTransaction } from "@/lib/api/stores";

function escapeCell(value: unknown): string {
  const safe = neutralizeSpreadsheetValue(value ?? "");
  const str = String(safe);
  // Quote when the value contains a comma, quote or newline; escape inner quotes.
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(","));
  return lines.join("\n");
}

function stamp(): string {
  return format(new Date(), "yyyy-MM-dd_HHmmss");
}

/** Stock Valuation: per-item quantity x unit cost, with a grand total. */
export function exportStockValuationReport(inventory: StoreItem[]): void {
  const rows = inventory.map((i) => {
    const unitCost = i.unit_cost ?? 0;
    return [
      i.name,
      i.sku ?? "",
      i.category ?? "",
      i.current_quantity,
      unitCost,
      Number((i.current_quantity * unitCost).toFixed(2)),
    ];
  });
  const total = inventory.reduce(
    (sum, i) => sum + i.current_quantity * (i.unit_cost ?? 0),
    0
  );
  rows.push(["TOTAL", "", "", "", "", Number(total.toFixed(2))]);
  const csv = toCsv(
    ["Item", "SKU", "Category", "Quantity", "Unit Cost", "Total Value"],
    rows
  );
  downloadText(csv, `stock-valuation_${stamp()}.csv`, "text/csv");
}

/** Movement Report: chronological list of stock-in/out transactions. */
export function exportMovementReport(transactions: StoreTransaction[]): void {
  const rows = transactions.map((t) => [
    format(new Date(t.created_at), "yyyy-MM-dd HH:mm"),
    t.store_item?.name ?? "",
    t.type,
    t.type === "stock_out" ? -Math.abs(t.quantity) : t.quantity,
    t.reason ?? "",
    t.reference ?? "",
  ]);
  const csv = toCsv(
    ["Date", "Item", "Type", "Quantity", "Reason", "Reference"],
    rows
  );
  downloadText(csv, `stock-movement_${stamp()}.csv`, "text/csv");
}

/** Reorder Report: items at or below their minimum stock level. */
export function exportReorderReport(inventory: StoreItem[]): void {
  const rows = inventory
    .filter((i) => i.current_quantity <= (i.min_stock_level ?? 10))
    .map((i) => {
      const min = i.min_stock_level ?? 10;
      const max = i.max_stock_level ?? min;
      return [
        i.name,
        i.sku ?? "",
        i.category ?? "",
        i.current_quantity,
        min,
        Math.max(max - i.current_quantity, min - i.current_quantity, 0),
        i.location ?? "",
      ];
    });
  const csv = toCsv(
    [
      "Item",
      "SKU",
      "Category",
      "Current Qty",
      "Min Level",
      "Suggested Reorder Qty",
      "Location",
    ],
    rows
  );
  downloadText(csv, `reorder-report_${stamp()}.csv`, "text/csv");
}
