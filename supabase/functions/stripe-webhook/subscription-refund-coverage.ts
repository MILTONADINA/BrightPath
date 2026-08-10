// deno-lint-ignore no-explicit-any
export type SubscriptionRefundCoverageDb = { from(table: string): any };

export type SubscriptionInvoiceRefundStatus = "paid" | "partial" | "refunded";

export function deriveSubscriptionInvoiceRefundStatus(
  totalAmount: number,
  remainingCoverage: number,
): SubscriptionInvoiceRefundStatus {
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    throw new Error("subscription invoice has an invalid total");
  }
  if (!Number.isFinite(remainingCoverage) || remainingCoverage < 0) {
    throw new Error("subscription refund coverage is invalid");
  }
  if (remainingCoverage <= 0) return "refunded";
  return remainingCoverage + 1e-9 >= totalAmount ? "paid" : "partial";
}

/**
 * Recompute invoice lifecycle from every remaining completed payment after one
 * Stripe payment is reduced/refunded. This deliberately does not copy the
 * current charge's terminal status onto an invoice that may have other top-ups.
 */
export async function recomputeSubscriptionInvoiceAfterRefund(
  db: SubscriptionRefundCoverageDb,
  invoiceId: string,
  tenantId: string,
): Promise<SubscriptionInvoiceRefundStatus> {
  const { data: invoice, error: invoiceReadError } = await db
    .from("subscription_invoices")
    .select("id, total_amount, currency, paid_at")
    .eq("id", invoiceId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (invoiceReadError || !invoice) {
    throw new Error(
      `subscription invoice coverage read failed for ${invoiceId}: ${
        invoiceReadError?.message ?? "invoice matched no row"
      }`,
    );
  }

  const { data: payments, error: paymentReadError } = await db
    .from("subscription_payments")
    .select("amount, currency")
    .eq("invoice_id", invoiceId)
    .eq("tenant_id", tenantId)
    .eq("status", "completed");
  if (paymentReadError) {
    throw new Error(
      `subscription refund coverage read failed for ${invoiceId}: ${
        paymentReadError.message ?? "unknown"
      }`,
    );
  }

  const invoiceCurrency = String(invoice.currency ?? "USD").toUpperCase();
  let remainingCoverage = 0;
  for (const payment of payments ?? []) {
    const paymentCurrency = String(payment.currency ?? "USD").toUpperCase();
    if (paymentCurrency !== invoiceCurrency) {
      throw new Error(
        `subscription refund coverage currency mismatch for ${invoiceId}`,
      );
    }
    const amount = Number(payment.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error(
        `subscription refund coverage amount invalid for ${invoiceId}`,
      );
    }
    remainingCoverage += amount;
  }

  const status = deriveSubscriptionInvoiceRefundStatus(
    Number(invoice.total_amount),
    Math.round(remainingCoverage * 100) / 100,
  );
  const { data: updated, error: updateError } = await db
    .from("subscription_invoices")
    .update({
      status,
      paid_at: status === "paid"
        ? invoice.paid_at ?? new Date().toISOString()
        : null,
    })
    .eq("id", invoiceId)
    .eq("tenant_id", tenantId)
    .select("id");
  if (updateError || !updated?.length) {
    throw new Error(
      `subscription invoice coverage update failed for ${invoiceId}: ${
        updateError?.message ?? "invoice matched no row"
      }`,
    );
  }
  return status;
}
