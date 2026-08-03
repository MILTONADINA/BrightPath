import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  reconcileFeePayment,
  reconcileStripeSubscriptionPayment,
  settleStripeSucceededPayment,
  StripeFeeInvoiceCreditError,
  type StripeFeeSettlementDb,
} from "./index.ts";

type FeePayment = {
  id: string;
  tenant_id: string;
  amount: string;
  invoice_id: string | null;
  payment_reference: string;
  status: string;
  metadata: Record<string, unknown> | null;
};

type SubscriptionPayment = {
  id: string;
  tenant_id: string;
  amount: string;
  invoice_id: string;
  payment_reference: string;
  status: string;
  processed_at: string | null;
};

type Filter = [column: string, value: unknown];

function matches(
  row: Record<string, unknown>,
  filters: Filter[],
): boolean {
  return filters.every(([column, value]) => {
    if (column === "metadata->>stripe_event_id") {
      const metadata = row.metadata as Record<string, unknown> | null;
      return metadata?.stripe_event_id === value;
    }
    return row[column] === value;
  });
}

function fakeSettlementDb(options: {
  fee?: FeePayment | null;
  subscription?: SubscriptionPayment | null;
  feeReadError?: { message: string };
  invoiceCreditError?: { message: string };
  feeInvoiceStatus?: string;
}) {
  const state = {
    fee: options.fee ?? null,
    subscription: options.subscription ?? null,
    subscriptionInvoice: options.subscription
      ? {
        id: options.subscription.invoice_id,
        tenant_id: options.subscription.tenant_id,
        status: "open",
        paid_at: null as string | null,
      }
      : null,
    invoiceCredits: 0,
    subscriptionClaims: 0,
    subscriptionInvoiceWrites: 0,
    feeInvoiceStatus: options.feeInvoiceStatus ?? "pending",
  };

  function rowFor(table: string): Record<string, unknown> | null {
    if (table === "payments") return state.fee;
    if (table === "subscription_payments") return state.subscription;
    if (table === "subscription_invoices") return state.subscriptionInvoice;
    return null;
  }

  const db = {
    from(table: string) {
      return {
        update(values: Record<string, unknown>) {
          const filters: Filter[] = [];
          const query = {
            eq(column: string, value: unknown) {
              filters.push([column, value]);
              return query;
            },
            select(_columns: string) {
              const row = rowFor(table);
              const matched = !!row && matches(row, filters);
              if (
                matched &&
                table === "subscription_payments" &&
                values.status === "completed"
              ) {
                state.subscriptionClaims += 1;
              }
              if (
                matched &&
                table === "subscription_invoices" &&
                values.status === "paid"
              ) {
                state.subscriptionInvoiceWrites += 1;
              }
              if (matched) Object.assign(row, values);
              return Promise.resolve({
                data: matched ? [{ ...row }] : [],
                error: null,
              });
            },
          };
          return query;
        },
        select(_columns: string) {
          const filters: Filter[] = [];
          const query = {
            eq(column: string, value: unknown) {
              filters.push([column, value]);
              return query;
            },
            maybeSingle() {
              if (table === "payments" && options.feeReadError) {
                return Promise.resolve({
                  data: null,
                  error: options.feeReadError,
                });
              }
              const row = rowFor(table);
              return Promise.resolve({
                data: row && matches(row, filters) ? { ...row } : null,
                error: null,
              });
            },
          };
          return query;
        },
      };
    },
    rpc(
      fn: string,
      args: Record<string, unknown>,
    ) {
      if (fn === "settle_mobile_money_fee_payment") {
        const payment = state.fee;
        if (options.invoiceCreditError) {
          return Promise.resolve({
            data: null,
            error: options.invoiceCreditError,
          });
        }
        if (
          !payment || payment.status !== "pending" ||
          args.p_payment_id !== payment.id ||
          args.p_tenant_id !== payment.tenant_id
        ) {
          return Promise.resolve({ data: "unchanged", error: null });
        }

        payment.status = "completed";
        payment.metadata = args.p_metadata as Record<string, unknown>;
        if (
          ["paid", "cancelled", "void", "refunded"].includes(
            state.feeInvoiceStatus,
          )
        ) {
          payment.invoice_id = null;
          payment.metadata = {
            ...payment.metadata,
            needs_review: true,
            review_reason: "late_payment_for_terminal_invoice",
          };
        } else {
          state.invoiceCredits += 1;
        }
        return Promise.resolve({ data: "settled", error: null });
      }

      if (fn === "settle_mobile_money_subscription_payment") {
        const payment = state.subscription;
        const invoice = state.subscriptionInvoice;
        if (
          !payment || payment.status !== "pending" ||
          args.p_payment_id !== payment.id ||
          args.p_tenant_id !== payment.tenant_id
        ) {
          return Promise.resolve({ data: "unchanged", error: null });
        }
        state.subscriptionClaims += 1;
        payment.status = "completed";
        payment.processed_at = String(args.p_processed_at);
        if (invoice) {
          if (
            ["paid", "cancelled", "void", "refunded"].includes(invoice.status)
          ) {
            payment.status = "refund_required";
          } else {
            invoice.status = "paid";
            state.subscriptionInvoiceWrites += 1;
          }
        }
        return Promise.resolve({ data: "settled", error: null });
      }

      assertEquals(fn, "credit_invoice_amount_paid");
      state.invoiceCredits += 1;
      return Promise.resolve({
        data: null,
        error: options.invoiceCreditError ?? null,
      });
    },
  } as StripeFeeSettlementDb;

  return { db, state };
}

const feePayment = (): FeePayment => ({
  id: "fee-1",
  tenant_id: "11111111-1111-1111-1111-111111111111",
  amount: "125.00",
  invoice_id: "22222222-2222-2222-2222-222222222222",
  payment_reference: "pi_fee",
  status: "pending",
  metadata: null,
});

const subscriptionPayment = (): SubscriptionPayment => ({
  id: "sub-1",
  tenant_id: "11111111-1111-1111-1111-111111111111",
  amount: "500.00",
  invoice_id: "33333333-3333-3333-3333-333333333333",
  payment_reference: "pi_subscription",
  status: "pending",
  processed_at: null,
});

Deno.test("concurrent duplicate succeeded webhooks credit a fee invoice exactly once", async () => {
  const fake = fakeSettlementDb({ fee: feePayment() });

  const [first, duplicate] = await Promise.all([
    settleStripeSucceededPayment(fake.db, "pi_fee", "evt_1"),
    settleStripeSucceededPayment(fake.db, "pi_fee", "evt_1"),
  ]);

  assertEquals(first, "fee-settled");
  assertEquals(duplicate, "fee-already-settled");
  assertEquals(fake.state.fee?.status, "completed");
  assertEquals(fake.state.invoiceCredits, 1);
  assertEquals(fake.state.subscriptionClaims, 0);
});

Deno.test("a failed fee PaymentIntent can later succeed and credit exactly once", async () => {
  const fake = fakeSettlementDb({ fee: feePayment() });

  const failedRows = await reconcileFeePayment(fake.db, "pi_fee", "pending", {
    status: "failed",
    metadata: { stripe_event_id: "evt_failed" },
  });
  assertEquals(failedRows.length, 1);
  assertEquals(fake.state.fee?.status, "failed");

  assertEquals(
    await settleStripeSucceededPayment(fake.db, "pi_fee", "evt_succeeded"),
    "fee-settled",
  );
  assertEquals(fake.state.fee?.status, "completed");
  assertEquals(fake.state.invoiceCredits, 1);

  assertEquals(
    await settleStripeSucceededPayment(fake.db, "pi_fee", "evt_succeeded"),
    "fee-already-settled",
  );
  assertEquals(fake.state.invoiceCredits, 1);
});

Deno.test("late fee cash is unlinked for review instead of crediting a terminal invoice", async () => {
  const payment = feePayment();
  payment.metadata = { checkout_session_id: "cs_preserved" };
  const fake = fakeSettlementDb({
    fee: payment,
    feeInvoiceStatus: "cancelled",
  });

  assertEquals(
    await settleStripeSucceededPayment(fake.db, "pi_fee", "evt_late"),
    "fee-settled",
  );
  assertEquals(fake.state.fee?.status, "completed");
  assertEquals(fake.state.fee?.invoice_id, null);
  assertEquals(fake.state.fee?.metadata?.needs_review, true);
  assertEquals(
    fake.state.fee?.metadata?.checkout_session_id,
    "cs_preserved",
  );
  assertEquals(
    fake.state.fee?.metadata?.review_reason,
    "late_payment_for_terminal_invoice",
  );
  assertEquals(fake.state.feeInvoiceStatus, "cancelled");
  assertEquals(fake.state.invoiceCredits, 0);
});

Deno.test("a genuinely absent fee row falls back to subscription settlement", async () => {
  const fake = fakeSettlementDb({
    fee: null,
    subscription: subscriptionPayment(),
  });

  assertEquals(
    await settleStripeSucceededPayment(
      fake.db,
      "pi_subscription",
      "evt_subscription",
    ),
    "subscription-settled",
  );
  assertEquals(fake.state.subscription?.status, "completed");
  assertEquals(fake.state.subscriptionInvoice?.status, "paid");
  assertEquals(fake.state.subscriptionClaims, 1);
  assertEquals(fake.state.subscriptionInvoiceWrites, 1);
  assertEquals(fake.state.invoiceCredits, 0);
});

Deno.test("a failed subscription PaymentIntent can later succeed and settle exactly once", async () => {
  const fake = fakeSettlementDb({
    fee: null,
    subscription: subscriptionPayment(),
  });

  assertEquals(
    await reconcileStripeSubscriptionPayment(
      fake.db,
      "pi_subscription",
      "pending",
      "failed",
    ),
    true,
  );
  assertEquals(fake.state.subscription?.status, "failed");
  assertEquals(fake.state.subscriptionInvoice?.status, "open");

  assertEquals(
    await settleStripeSucceededPayment(
      fake.db,
      "pi_subscription",
      "evt_subscription_succeeded",
    ),
    "subscription-settled",
  );
  assertEquals(fake.state.subscription?.status, "completed");
  assertEquals(fake.state.subscriptionInvoice?.status, "paid");
  assertEquals(fake.state.subscriptionClaims, 1);
  assertEquals(fake.state.subscriptionInvoiceWrites, 1);

  await settleStripeSucceededPayment(
    fake.db,
    "pi_subscription",
    "evt_subscription_succeeded",
  );
  assertEquals(fake.state.subscriptionInvoiceWrites, 1);
});

Deno.test("an atomic fee-settlement failure leaves the payment pending for provider retry", async () => {
  const fake = fakeSettlementDb({
    fee: feePayment(),
    invoiceCreditError: { message: "invoice unavailable" },
  });

  await assertRejects(
    () => settleStripeSucceededPayment(fake.db, "pi_fee", "evt_credit_error"),
    StripeFeeInvoiceCreditError,
    "invoice credit failed",
  );
  assertEquals(fake.state.fee?.status, "pending");
  assertEquals(
    fake.state.fee?.invoice_id,
    "22222222-2222-2222-2222-222222222222",
  );
  assertEquals(fake.state.invoiceCredits, 0);
  assertEquals(fake.state.subscriptionClaims, 0);
});

Deno.test("a fee lookup error fails closed before subscription fallback", async () => {
  const fake = fakeSettlementDb({
    fee: null,
    subscription: subscriptionPayment(),
    feeReadError: { message: "database unavailable" },
  });

  await assertRejects(
    () =>
      settleStripeSucceededPayment(
        fake.db,
        "pi_subscription",
        "evt_read_error",
      ),
    Error,
    "fee payment lookup failed",
  );
  assertEquals(fake.state.subscriptionClaims, 0);
  assertEquals(fake.state.subscription?.status, "pending");
});
