import {
  assertWithinMaterializationLimit,
  unwrapPage,
} from "../pagination";
import { backendApi } from "../backend-api-client";
import type { Payment } from "./types";
import { assertPaymentPage } from "./payment-page-validation";
import { isWireRecord } from "./wire-response-validation";

export type PaymentExportRow = Payment & {
  students: {
    id: string;
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  invoices: { id: string; invoice_number: string } | null;
};

export interface PaymentExportFilters {
  fromDate?: string;
  toDate?: string;
  status?: string;
  method?: string;
}

interface PaymentExportPage {
  data: PaymentExportRow[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
    generation: string;
  };
}

function wireParams(
  filters: PaymentExportFilters,
  after?: string,
): Record<string, string | number> {
  return {
    ...(filters.fromDate ? { start_date: filters.fromDate } : {}),
    ...(filters.toDate ? { end_date: filters.toDate } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.method ? { method: filters.method } : {}),
    limit: 100,
    ...(after ? { after } : {}),
  };
}

async function fetchPaymentExportPage(
  filters: PaymentExportFilters,
  after?: string,
): Promise<PaymentExportPage> {
  const page = unwrapPage(
    await backendApi.get<unknown>("/finance/payments/export-page", {
      params: wireParams(filters, after),
    }),
  );
  assertPaymentPage(page, { firstPage: !after });
  if (
    !isWireRecord(page.meta) ||
    typeof page.meta.generation !== "string" ||
    !/^[a-f0-9]{32}$/.test(page.meta.generation)
  ) {
    throw new Error("Payment export omitted its authoritative page contract");
  }
  return page as PaymentExportPage;
}

/** Materialize one stable export snapshot, rejecting false EOF or mixed pages. */
export async function fetchAllPaymentExportRows(
  filters: PaymentExportFilters = {},
): Promise<PaymentExportRow[]> {
  const rows: PaymentExportRow[] = [];
  const rowIds = new Set<string>();
  const seenCursors = new Set<string>();
  let after: string | undefined;
  let expectedTotal: number | undefined;
  let expectedGeneration: string | undefined;
  while (true) {
    const page = await fetchPaymentExportPage(filters, after);
    expectedTotal ??= page.meta.total;
    expectedGeneration ??= page.meta.generation;
    if (
      page.meta.total !== expectedTotal ||
      page.meta.generation !== expectedGeneration
    ) {
      throw new Error("Payment export pagination snapshot changed between pages");
    }
    assertWithinMaterializationLimit(rows.length + page.data.length, {
      resource: "Payment export",
      maxRows: 10_000,
    });
    if (page.data.some((row) => rowIds.has(row.id))) {
      throw new Error("Payment export pagination repeated a row identity");
    }
    page.data.forEach((row) => rowIds.add(row.id));
    rows.push(...page.data);
    if (!page.meta.hasMore) {
      if (rows.length !== expectedTotal) {
        throw new Error("Payment export pagination ended before the authoritative total");
      }
      return rows;
    }
    const next = page.meta.nextCursor;
    if (!next || next === after || seenCursors.has(next)) {
      throw new Error("Payment export pagination did not advance its cursor");
    }
    seenCursors.add(next);
    after = next;
  }
}
