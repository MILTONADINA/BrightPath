/**
 * Stores inventory report generators.
 *
 * Builds CSV exports from data already loaded into the Stores Dashboard
 * (no extra backend round-trip needed). All string cells are run through
 * the shared CSV encoder to preserve cells and block formula injection.
 */
import { format } from "date-fns";
import { downloadText } from "@/lib/utils/download";
import { buildCsv } from '@/lib/csv/serializeCsv';
import type { StoreItem, StoreTransaction } from "@/lib/api/stores";
import {
  multiplyExactMoneyByDecimal,
  normalizeExactMoney,
  sumExactMoney,
} from '@/lib/exact-money';
import { normalizeCurrencyCode } from '@/lib/fee-currency';
import {
  compareStoreQuantities,
  isExactStoreQuantity,
  suggestedStoreReorderQuantity,
} from '@/lib/store-quantity';

function reportRows(headers: string[], rows: Array<Array<unknown>>) {
  return [headers, ...rows];
}

function stamp(): string {
  return format(new Date(), "yyyy-MM-dd_HHmmss");
}

/** Stock Valuation: per-item quantity x unit cost, with a grand total. */
export function exportStockValuationReport(
  inventory: StoreItem[],
  currencyValue: unknown,
): void {
  const currency = normalizeCurrencyCode(currencyValue);
  if (!currency || currency === 'XXX') {
    throw new Error('Inventory valuation currency is unavailable');
  }
  const itemTotals: string[] = [];
  const rows = inventory.map((i) => {
    const unitCost = normalizeExactMoney(i.unit_cost);
    const itemTotal =
      unitCost === null || !isExactStoreQuantity(i.current_quantity)
        ? null
        : multiplyExactMoneyByDecimal(unitCost, i.current_quantity);
    if (unitCost === null || itemTotal === null) {
      throw new Error(`Inventory item ${i.id} has an invalid valuation`);
    }
    itemTotals.push(itemTotal);
    return [
      i.name,
      i.sku ?? "",
      i.category ?? "",
      i.current_quantity,
      unitCost,
      currency,
      itemTotal,
    ];
  });
  rows.push([
    "TOTAL",
    "",
    "",
    "",
    "",
    currency,
    sumExactMoney(itemTotals, 'inventory valuation'),
  ]);
  const csv = buildCsv(reportRows(
    ["Item", "SKU", "Category", "Quantity", "Unit Cost", "Currency", "Total Value"],
    rows
  ), { lineEnding: '\n' });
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
  const csv = buildCsv(reportRows(
    ["Date", "Item", "Type", "Quantity", "Reason", "Reference"],
    rows
  ), { lineEnding: '\n' });
  downloadText(csv, `stock-movement_${stamp()}.csv`, "text/csv");
}

/** Reorder Report: items at or below their minimum stock level. */
export function exportReorderReport(inventory: StoreItem[]): void {
  const rows: Array<Array<unknown>> = [];
  for (const i of inventory) {
    const min = i.min_stock_level ?? '10.00';
    const max = i.max_stock_level ?? min;
    const comparison = compareStoreQuantities(i.current_quantity, min);
    if (comparison === null) {
      throw new Error(`Inventory item ${i.id} has an invalid quantity`);
    }
    if (comparison > 0) continue;
    const suggested = suggestedStoreReorderQuantity(i.current_quantity, min, max);
    if (suggested === null) {
      throw new Error(`Inventory item ${i.id} has an invalid reorder quantity`);
    }
    rows.push([
      i.name,
      i.sku ?? "",
      i.category ?? "",
      i.current_quantity,
      min,
      suggested,
      i.location ?? "",
    ]);
  }
  const csv = buildCsv(reportRows(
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
  ), { lineEnding: '\n' });
  downloadText(csv, `reorder-report_${stamp()}.csv`, "text/csv");
}
