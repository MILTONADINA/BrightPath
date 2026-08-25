import { backendApi } from "../backend-api-client";
import { unwrapPage } from "../pagination";
import type { PaymentHistoryItem } from "./types";

export interface PaymentHistoryPage {
  data: PaymentHistoryItem[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}

export async function fetchPaymentsByInvoiceIds(invoiceIds: string[]) {
  const { data } = await backendApi.get("/finance/payments/by-invoices", {
    params: { invoiceIds: invoiceIds.join(",") },
  });
  return data;
}

/** Preserve the cursor envelope on the parent-accessible payment timeline. */
export async function fetchPaymentHistoryForTimeline(params: {
  studentId?: string;
  invoiceId?: string;
  limit?: number;
  after?: string;
}): Promise<PaymentHistoryPage> {
  if (params.studentId) {
    const query: Record<string, string | number> = {};
    if (params.invoiceId) query.invoiceId = params.invoiceId;
    if (params.limit) query.limit = params.limit;
    if (params.after) query.after = params.after;
    const response = await backendApi.get<PaymentHistoryItem[]>(
      `/finance/students/${params.studentId}/payments`,
      { params: query },
    );
    const page = unwrapPage(response);
    if (
      !Array.isArray(page.data) ||
      typeof page.meta?.total !== "number" ||
      typeof page.meta.limit !== "number" ||
      typeof page.meta.hasMore !== "boolean" ||
      (page.meta.hasMore && typeof page.meta.nextCursor !== "string")
    ) {
      throw new Error("Invalid payment-history page response");
    }
    return {
      data: page.data,
      meta: {
        total: page.meta.total,
        limit: page.meta.limit,
        hasMore: page.meta.hasMore,
        nextCursor: page.meta.nextCursor ?? null,
      },
    };
  }
  if (params.invoiceId) {
    const rows = await fetchPaymentsByInvoiceIds([params.invoiceId]);
    if (!Array.isArray(rows)) {
      throw new Error("Invalid payment-history response");
    }
    return {
      data: rows as PaymentHistoryItem[],
      meta: {
        total: rows.length,
        limit: rows.length,
        hasMore: false,
        nextCursor: null,
      },
    };
  }
  return {
    data: [],
    meta: {
      total: 0,
      limit: params.limit ?? 20,
      hasMore: false,
      nextCursor: null,
    },
  };
}
