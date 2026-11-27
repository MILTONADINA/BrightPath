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
  currency: string;
  invoice_id: string | null;
  payment_method: "stripe";
  payment_reference: string;
  status: string;
  metadata: Record<string, unknown> | null;
};

type SubscriptionPayment = {
  id: string;
  tenant_id: string;
  amount: string;
  currency: string | null;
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
  feeRearmRaceStatus?: string;
}) {
  const state = {
    fee: options.fee ?? null,
    subscription: options.subscription ?? null,
    subscriptionInvoice: options.subscription
      ? {
        id: options.subscription.invoice_id,
        tenant_id: options.subscription.tenant_id,
        status: "pending",
        total_amount: options.subscription.amount,
        currency: options.subscription.currency,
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

  const stripeClient = {
    reconcileSubscription(args: Record<string, unknown>) {
      const payment = state.subscription;
      if (
        !payment || payment.tenant_id !== args.tenant_id ||
        payment.payment_reference !== args.payment_reference ||
        payment.status !== args.from_status
      ) {
        return Promise.resolve({ applied: false });
      }
      payment.status = String(args.status);
      if (args.status === "completed") {
        state.subscriptionClaims += 1;
        if (state.subscriptionInvoice) {
          state.subscriptionInvoice.status = "paid";
          state.subscriptionInvoice.paid_at = "2026-08-14T12:00:00.000Z";
          state.subscriptionInvoiceWrites += 1;
        }
      }
      return Promise.resolve({
        applied: true,
        payment_status: payment.status,
        invoice_status: state.subscriptionInvoice?.status ?? null,
        ...(args.status === "completed"
          ? {
            completed_coverage: payment.amount,
            plan_activated: true,
          }
          : {}),
      });
    },
  };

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
            is(column: string, value: unknown) {
              filters.push([column, value]);
              return query;
            },
            select(_columns: string) {
              if (
                table === "payments" && values.status === "pending" &&
                options.feeRearmRaceStatus && state.fee?.status === "failed"
              ) {
                state.fee.status = options.feeRearmRaceStatus;
              }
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
            // deno-lint-ignore no-explicit-any
            then(resolve: any, reject: any) {
              const row = rowFor(table);
              return Promise.resolve({
                data: row && matches(row, filters) ? [{ ...row }] : [],
                error: null,
              }).then(resolve, reject);
            },
          };
          return query;
        },
      };
    },
    rpc(
      fn: string,
      _args: Record<string, unknown>,
    ) {
      assertEquals(fn, "credit_invoice_amount_paid");
      state.invoiceCredits += 1;
      return Promise.resolve({
        data: null,
        error: options.invoiceCreditError ?? null,
      });
    },
    settleMobileMoney(args: Record<string, unknown>) {
      if (args.kind === "fee") {
        const payment = state.fee;
        if (options.invoiceCreditError) {
          return Promise.resolve({
            data: null,
            error: options.invoiceCreditError,
          });
        }
        if (
          !payment ||
          args.payment_id !== payment.id ||
          args.tenant_id !== payment.tenant_id
        ) {
          return Promise.resolve({ data: "unchanged", error: null });
        }

        if (payment.status === "completed") {
          return Promise.resolve({ data: "settled", error: null });
        }
        if (payment.status !== "pending") {
          return Promise.resolve({ data: "unchanged", error: null });
        }

        if (
          args.provider_amount !== payment.amount ||
          args.provider_currency !== payment.currency
        ) {
          payment.status = "completed";
          payment.invoice_id = null;
          payment.amount = String(args.provider_amount);
          payment.currency = String(args.provider_currency);
          payment.metadata = {
            ...payment.metadata,
            needs_review: true,
            review_reason: "provider_payment_amount_mismatch",
          };
          return Promise.resolve({ data: "quarantined", error: null });
        }

        payment.status = "completed";
        payment.metadata = args.metadata as Record<string, unknown>;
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

      return Promise.resolve({ data: "unchanged", error: null });
    },
  } as StripeFeeSettlementDb;

  return { db, state, stripeClient };
}

const feePayment = (): FeePayment => ({
  id: "fee-1",
  tenant_id: "11111111-1111-1111-1111-111111111111",
  amount: "125.00",
  currency: "USD",
  invoice_id: "22222222-2222-2222-2222-222222222222",
  payment_method: "stripe",
  payment_reference: "pi_fee",
  status: "pending",
  metadata: { stripe_livemode: true },
});

const subscriptionPayment = (): SubscriptionPayment => ({
  id: "sub-1",
  tenant_id: "11111111-1111-1111-1111-111111111111",
  amount: "500.00",
  currency: "USD",
  invoice_id: "33333333-3333-3333-3333-333333333333",
  payment_reference: "pi_subscription",
  status: "pending",
  processed_at: null,
});

function settleFeeCapture(
  fake: ReturnType<typeof fakeSettlementDb>,
  eventId: string,
  amount = "125.00",
  currency = "USD",
  livemode = true,
  source: "platform" | "tenant" = "tenant",
) {
  return settleStripeSucceededPayment(
    fake.db,
    "pi_fee",
    eventId,
    amount,
    currency,
    fake.db as never,
    fake.stripeClient,
    "11111111-1111-1111-1111-111111111111",
    livemode,
    source,
  );
}

Deno.test("concurrent duplicate succeeded webhooks credit a fee invoice exactly once", async () => {
  const fake = fakeSettlementDb({ fee: feePayment() });

  const [first, duplicate] = await Promise.all([
    settleFeeCapture(fake, "evt_1"),
    settleFeeCapture(fake, "evt_1"),
  ]);

  assertEquals(first, "fee-settled");
  assertEquals(duplicate, "fee-settled");
  assertEquals(fake.state.fee?.status, "completed");
  assertEquals(fake.state.invoiceCredits, 1);
  assertEquals(fake.state.subscriptionClaims, 0);
});

Deno.test("a reserved test-mode fee payment rejects a live-mode success event", async () => {
  const payment = feePayment();
  payment.metadata = { stripe_livemode: false };
  const fake = fakeSettlementDb({ fee: payment });

  await assertRejects(
    () => settleFeeCapture(fake, "evt_wrong_mode"),
    StripeFeeInvoiceCreditError,
    "event mode does not match",
  );
  assertEquals(fake.state.fee?.status, "pending");
  assertEquals(fake.state.invoiceCredits, 0);
});

Deno.test("a matching test-mode event still cannot credit the production fee ledger", async () => {
  const payment = feePayment();
  payment.metadata = { stripe_livemode: false };
  const fake = fakeSettlementDb({ fee: payment });

  await assertRejects(
    () => settleFeeCapture(fake, "evt_test_mode", "125.00", "USD", false),
    StripeFeeInvoiceCreditError,
    "test-mode Stripe events cannot settle",
  );
  assertEquals(fake.state.invoiceCredits, 0);
  assertEquals(fake.state.fee?.status, "pending");
});

Deno.test("a failed fee PaymentIntent can later succeed and credit exactly once", async () => {
  const fake = fakeSettlementDb({ fee: feePayment() });

  const failedRows = await reconcileFeePayment(
    fake.db,
    fake.state.fee!.tenant_id,
    "pi_fee",
    "pending",
    {
      status: "failed",
      livemode: true,
      metadata: { stripe_event_id: "evt_failed" },
    },
  );
  assertEquals(failedRows.length, 1);
  assertEquals(fake.state.fee?.status, "failed");

  assertEquals(
    await settleFeeCapture(fake, "evt_succeeded"),
    "fee-settled",
  );
  assertEquals(fake.state.fee?.status, "completed");
  assertEquals(fake.state.invoiceCredits, 1);

  assertEquals(
    await settleFeeCapture(fake, "evt_succeeded"),
    "fee-settled",
  );
  assertEquals(fake.state.invoiceCredits, 1);
});

Deno.test("late fee cash is unlinked for review instead of crediting a terminal invoice", async () => {
  const payment = feePayment();
  payment.metadata = {
    checkout_session_id: "cs_preserved",
    stripe_livemode: true,
  };
  const fake = fakeSettlementDb({
    fee: payment,
    feeInvoiceStatus: "cancelled",
  });

  assertEquals(
    await settleFeeCapture(fake, "evt_late"),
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

Deno.test("signed Stripe amount mismatch is atomically quarantined without invoice credit", async () => {
  const fake = fakeSettlementDb({ fee: feePayment() });
  assertEquals(
    await settleFeeCapture(fake, "evt_amount_mismatch", "126.00"),
    "fee-settled",
  );
  assertEquals(fake.state.fee?.status, "completed");
  assertEquals(fake.state.fee?.invoice_id, null);
  assertEquals(fake.state.fee?.metadata?.needs_review, true);
  assertEquals(fake.state.fee?.amount, "126.00");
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
      "500.00",
      "USD",
      fake.db as never,
      fake.stripeClient,
      "11111111-1111-1111-1111-111111111111",
      false,
      "platform",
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
      fake.stripeClient,
      "11111111-1111-1111-1111-111111111111",
      "pi_subscription",
      "pending",
      "failed",
      "500.00",
      "USD",
      false,
      "platform",
    ),
    true,
  );
  assertEquals(fake.state.subscription?.status, "failed");
  assertEquals(fake.state.subscriptionInvoice?.status, "pending");

  assertEquals(
    await settleStripeSucceededPayment(
      fake.db,
      "pi_subscription",
      "evt_subscription_succeeded",
      "500.00",
      "USD",
      fake.db as never,
      fake.stripeClient,
      "11111111-1111-1111-1111-111111111111",
      false,
      "platform",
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
    "500.00",
    "USD",
    fake.db as never,
    fake.stripeClient,
    "11111111-1111-1111-1111-111111111111",
    false,
    "platform",
  );
  assertEquals(fake.state.subscriptionInvoiceWrites, 1);
});

Deno.test("an atomic fee-settlement failure leaves the payment pending for provider retry", async () => {
  const fake = fakeSettlementDb({
    fee: feePayment(),
    invoiceCreditError: { message: "invoice unavailable" },
  });

  await assertRejects(
    () => settleFeeCapture(fake, "evt_credit_error"),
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

Deno.test("a zero-row failed re-arm cannot acknowledge a concurrent cancelled transition", async () => {
  const payment = feePayment();
  payment.status = "failed";
  const fake = fakeSettlementDb({
    fee: payment,
    feeRearmRaceStatus: "cancelled",
  });

  await assertRejects(
    () => settleFeeCapture(fake, "evt_race"),
    StripeFeeInvoiceCreditError,
    "no canonical settlement claim",
  );
  assertEquals(payment.status, "cancelled");
  assertEquals(fake.state.invoiceCredits, 0);
});

Deno.test("a platform-authenticated event cannot settle a tenant fee payment", async () => {
  const fake = fakeSettlementDb({ fee: feePayment() });
  await assertRejects(
    () =>
      settleFeeCapture(
        fake,
        "evt_platform_fee",
        "125.00",
        "USD",
        true,
        "platform",
      ),
    StripeFeeInvoiceCreditError,
    "does not own the fee payment",
  );
  assertEquals(fake.state.fee?.status, "pending");
  assertEquals(fake.state.invoiceCredits, 0);
});

Deno.test("fee settlement rejects missing or nonboolean event and reservation modes", async () => {
  for (const persistedMode of [undefined, null, "true"]) {
    const payment = feePayment();
    payment.metadata = { stripe_livemode: persistedMode };
    const fake = fakeSettlementDb({ fee: payment });
    await assertRejects(
      () => settleFeeCapture(fake, "evt_bad_reserved_mode"),
      StripeFeeInvoiceCreditError,
      "reserved Stripe payment mode is missing or malformed",
    );
    assertEquals(fake.state.invoiceCredits, 0);
  }

  for (const eventMode of [undefined, null, "true"]) {
    const fake = fakeSettlementDb({ fee: feePayment() });
    await assertRejects(
      () =>
        settleStripeSucceededPayment(
          fake.db,
          "pi_fee",
          "evt_bad_event_mode",
          "125.00",
          "USD",
          fake.db as never,
          fake.stripeClient,
          "11111111-1111-1111-1111-111111111111",
          eventMode as never,
          "tenant",
        ),
      StripeFeeInvoiceCreditError,
      "Stripe event mode is missing or malformed",
    );
    assertEquals(fake.state.invoiceCredits, 0);
  }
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
        "500.00",
        "USD",
      ),
    Error,
    "fee payment lookup failed",
  );
  assertEquals(fake.state.subscriptionClaims, 0);
  assertEquals(fake.state.subscription?.status, "pending");
});
