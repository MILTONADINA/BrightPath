// Regression coverage for a successful Daraja callback whose
// CallbackMetadata is absent, null, or unusable.
//
// ResultCode 0 alone is not enough to credit a student-fee invoice: without
// CallbackMetadata there is no provider amount to validate. The payment must
// remain pending for stale-payment reconciliation, while a checked
// webhook_logs error record makes the anomaly operator-visible. Normal
// metadata-bearing callbacks and concurrent replays must still credit exactly
// once through the pending->completed compare-and-set.
//
// Run:
// deno test --no-lock --no-check --allow-all supabase/functions/mpesa-webhook/callback-settlement_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { processCallback, RetryableMpesaSettlementError } from "./index.ts";
import type { DecimalMoneyString } from "../_shared/exact-money.ts";

type PaymentRow = {
  id: string;
  status: string;
  tenant_id: string;
  invoice_id: string;
  amount: DecimalMoneyString;
  payment_reference: string;
  payment_method: string;
  receipt_number?: string;
  metadata?: Record<string, unknown> | null;
};

type SubscriptionPaymentRow = PaymentRow;

type UpdateAttempt = {
  values: Record<string, unknown>;
  filters: Array<[string, unknown]>;
};

const TENANT = "11111111-1111-1111-1111-111111111111";
const INVOICE = "22222222-2222-2222-2222-222222222222";
const CHECKOUT = "ws_CO_260720261200001234567890";

type MetadataMode =
  | "valid"
  | "absent"
  | "null"
  | "empty"
  | "amount_without_receipt"
  | "mismatched_amount"
  | "duplicate_conflicting"
  | "zero_amount"
  | "negative_amount";

function callback(metadataMode: MetadataMode) {
  const callbackMetadata = metadataMode === "valid"
    ? {
      Item: [
        { Name: "Amount", Value: 150.5 },
        { Name: "MpesaReceiptNumber", Value: "TGP7ABC123" },
        { Name: "TransactionDate", Value: 20260726120000 },
        { Name: "PhoneNumber", Value: 254700000001 },
      ],
    }
    : metadataMode === "amount_without_receipt"
    ? {
      // Deliberately mismatched: usability must be checked before the amount
      // mismatch branch, because no receipt means this success is unverified.
      Item: [{ Name: "Amount", Value: 999 }],
    }
    : metadataMode === "mismatched_amount"
    ? {
      Item: [
        { Name: "Amount", Value: 999 },
        { Name: "MpesaReceiptNumber", Value: "TGP7ABC123" },
        { Name: "TransactionDate", Value: 20260726120000 },
        { Name: "PhoneNumber", Value: 254700000001 },
      ],
    }
    : metadataMode === "duplicate_conflicting"
    ? {
      Item: [
        { Name: "Amount", Value: 150.5 },
        { Name: "Amount", Value: 999 },
        { Name: "MpesaReceiptNumber", Value: "TGP7ABC123" },
        { Name: "TransactionDate", Value: 20260726120000 },
        { Name: "PhoneNumber", Value: 254700000001 },
      ],
    }
    : metadataMode === "zero_amount" || metadataMode === "negative_amount"
    ? {
      // A receipt cannot make a non-positive provider amount real money.
      Item: [
        {
          Name: "Amount",
          Value: metadataMode === "zero_amount" ? 0 : -150.5,
        },
        { Name: "MpesaReceiptNumber", Value: "TGP7ABC123" },
        { Name: "TransactionDate", Value: 20260726120000 },
        { Name: "PhoneNumber", Value: 254700000001 },
      ],
    }
    : metadataMode === "empty"
    ? { Item: [] }
    : null;

  return {
    Body: {
      stkCallback: {
        MerchantRequestID: "merchant-1",
        CheckoutRequestID: CHECKOUT,
        ResultCode: 0,
        ResultDesc: "The service request is processed successfully.",
        ...(metadataMode === "absent"
          ? {}
          : { CallbackMetadata: callbackMetadata }),
      },
    },
  } as Parameters<typeof processCallback>[1];
}

function failedCallback(resultCode: number) {
  return {
    Body: {
      stkCallback: {
        MerchantRequestID: "merchant-1",
        CheckoutRequestID: CHECKOUT,
        ResultCode: resultCode,
        ResultDesc: "The request did not complete.",
      },
    },
  } as Parameters<typeof processCallback>[1];
}

/**
 * Stateful fake for processCallback. Selects return snapshots, while the
 * update applies its filters against current state when maybeSingle executes.
 * Thus Promise.all can model two deliveries that both read "pending" before
 * only one wins the database compare-and-set.
 */
function fakeSupabase(
  options: {
    webhookInsertError?: unknown;
    paymentLookupError?: unknown;
    subscriptionLookupError?: unknown;
    includePayment?: boolean;
    includeSubscription?: boolean;
    paymentMethod?: string;
  } = {},
) {
  const payment: PaymentRow = {
    id: "payment-1",
    status: "pending",
    tenant_id: TENANT,
    invoice_id: INVOICE,
    amount: "150.50",
    payment_reference: CHECKOUT,
    payment_method: options.paymentMethod ?? "mpesa",
  };
  const subscriptionPayment: SubscriptionPaymentRow = {
    id: "subscription-payment-1",
    status: "pending",
    tenant_id: TENANT,
    invoice_id: INVOICE,
    amount: "150.50",
    payment_reference: CHECKOUT,
    payment_method: "mpesa",
  };
  const updates: UpdateAttempt[] = [];
  const settlementCalls: Record<string, unknown>[] = [];
  const webhookLogs: Record<string, unknown>[] = [];
  let feeSettlementClaims = 0;

  const matchesPayment = (filters: Array<[string, unknown]>) =>
    options.includePayment !== false &&
    filters.every(([column, value]) =>
      (payment as unknown as Record<string, unknown>)[column] === value
    );

  const client = {
    from(table: string) {
      if (table === "payments") {
        return {
          select(columns: string) {
            const filters: Array<[string, unknown]> = [];
            const query = {
              eq(column: string, value: unknown) {
                filters.push([column, value]);
                return query;
              },
              // deno-lint-ignore require-await
              async maybeSingle() {
                if (options.paymentLookupError) {
                  return { data: null, error: options.paymentLookupError };
                }
                if (!matchesPayment(filters)) {
                  return { data: null, error: null };
                }
                const snapshot = { ...payment };
                return {
                  data: columns === "tenant_id"
                    ? { tenant_id: snapshot.tenant_id }
                    : snapshot,
                  error: null,
                };
              },
            };
            return query;
          },
          update(values: Record<string, unknown>) {
            const attempt: UpdateAttempt = { values, filters: [] };
            updates.push(attempt);
            const query = {
              eq(column: string, value: unknown) {
                attempt.filters.push([column, value]);
                return query;
              },
              select(_columns: string) {
                return query;
              },
              // deno-lint-ignore require-await
              async maybeSingle() {
                if (!matchesPayment(attempt.filters)) {
                  return { data: null, error: null };
                }
                Object.assign(payment, values);
                return { data: { id: payment.id }, error: null };
              },
            };
            return query;
          },
        };
      }

      if (table === "subscription_payments") {
        return {
          select(columns: string) {
            const filters: Array<[string, unknown]> = [];
            const query = {
              eq(column: string, value: unknown) {
                filters.push([column, value]);
                return query;
              },
              // deno-lint-ignore require-await
              async maybeSingle() {
                const matches = options.includeSubscription === true &&
                  filters.every(([column, value]) =>
                    (subscriptionPayment as unknown as Record<string, unknown>)[
                      column
                    ] === value
                  );
                return {
                  data: matches
                    ? columns === "tenant_id"
                      ? { tenant_id: subscriptionPayment.tenant_id }
                      : { ...subscriptionPayment }
                    : null,
                  error: options.subscriptionLookupError ?? null,
                };
              },
            };
            return query;
          },
          update(values: Record<string, unknown>) {
            const filters: Array<[string, unknown]> = [];
            const query = {
              eq(column: string, value: unknown) {
                filters.push([column, value]);
                return query;
              },
              select(_columns: string) {
                return query;
              },
              // deno-lint-ignore require-await
              async maybeSingle() {
                const matches = options.includeSubscription === true &&
                  filters.every(([column, value]) =>
                    (subscriptionPayment as unknown as Record<string, unknown>)[
                      column
                    ] === value
                  );
                if (!matches) return { data: null, error: null };
                Object.assign(subscriptionPayment, values);
                return { data: { id: subscriptionPayment.id }, error: null };
              },
            };
            return query;
          },
        };
      }

      if (table === "webhook_logs") {
        return {
          // deno-lint-ignore require-await
          async insert(row: Record<string, unknown>) {
            webhookLogs.push(row);
            return {
              data: null,
              error: options.webhookInsertError ?? null,
            };
          },
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
    // deno-lint-ignore require-await
    async settleMobileMoney(args: Record<string, unknown>) {
      settlementCalls.push(args);
      if (args.kind === "fee") {
        if (
          args.payment_id !== payment.id ||
          args.tenant_id !== payment.tenant_id
        ) {
          return { data: "unchanged", error: null };
        }
        if (payment.status === "completed") {
          return { data: "settled", error: null };
        }
        if (payment.status !== "pending") {
          return { data: "unchanged", error: null };
        }
        if (args.provider_amount !== payment.amount) {
          payment.status = "completed";
          payment.invoice_id = null as unknown as string;
          payment.amount = String(args.provider_amount);
          payment.metadata = {
            needs_review: true,
            review_reason: "provider_payment_amount_mismatch",
          };
          return { data: "quarantined", error: null };
        }
        feeSettlementClaims += 1;
        payment.status = "completed";
        return { data: "settled", error: null };
      }
      if (args.kind === "subscription") {
        if (args.provider_amount !== subscriptionPayment.amount) {
          subscriptionPayment.status = "refund_required";
          subscriptionPayment.amount = String(args.provider_amount);
          return { data: "quarantined", error: null };
        }
        subscriptionPayment.status = "completed";
        return { data: "settled", error: null };
      }
      return { data: null, error: null };
    },
  };

  return {
    client,
    payment,
    subscriptionPayment,
    updates,
    settlementCalls,
    webhookLogs,
    get feeSettlementClaims() {
      return feeSettlementClaims;
    },
  };
}

Deno.test("ResultCode 0 with CallbackMetadata claims and credits exactly once", async () => {
  const fake = fakeSupabase();

  await processCallback(
    fake.client,
    callback("valid"),
    "196.201.214.200",
    undefined,
    TENANT,
  );

  assertEquals(fake.payment.status, "completed");
  // INV-SEC-036: the callback's MpesaReceiptNumber is never written before
  // settlement (nothing authenticates it); after the canonical settlement it
  // is stored once, as reference data only.
  assertEquals(fake.updates.length, 1);
  assertEquals(Object.keys(fake.updates[0].values).sort(), [
    "receipt_number",
    "updated_at",
  ]);
  assertEquals(fake.updates[0].filters, [
    ["id", "payment-1"],
    ["tenant_id", TENANT],
    ["status", "completed"],
  ]);
  assertEquals(fake.payment.receipt_number, "TGP7ABC123");
  assertEquals(fake.settlementCalls.length, 1);
  assertEquals(fake.settlementCalls[0].kind, "fee");
  assertEquals(fake.settlementCalls[0].payment_id, "payment-1");
  assertEquals(fake.settlementCalls[0].tenant_id, TENANT);
  assertEquals(fake.settlementCalls[0].amount, undefined);
  assertEquals(fake.feeSettlementClaims, 1);
});

for (
  const metadataMode of [
    "absent",
    "null",
    "empty",
    "amount_without_receipt",
    "zero_amount",
    "negative_amount",
    "duplicate_conflicting",
  ] as const
) {
  Deno.test(`ResultCode 0 with ${metadataMode} CallbackMetadata stays pending, does not credit, and records the anomaly`, async () => {
    const fake = fakeSupabase();
    const errors: unknown[][] = [];
    const originalError = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args);
    };

    try {
      await assertRejects(
        () =>
          processCallback(
            fake.client,
            callback(metadataMode),
            "196.201.214.200",
            undefined,
            TENANT,
          ),
        RetryableMpesaSettlementError,
        "lacks exact CallbackMetadata",
      );
    } finally {
      console.error = originalError;
    }

    assertEquals(fake.payment.status, "pending");
    assertEquals(fake.updates.length, 0);
    assertEquals(fake.settlementCalls.length, 0);
    assertEquals(fake.webhookLogs.length, 1);
    assertEquals(fake.webhookLogs[0].provider, "mpesa");
    assertEquals(fake.webhookLogs[0].status, "error");
    assert(
      String(fake.webhookLogs[0].error_message).includes(
        "ResultCode 0 without usable CallbackMetadata",
      ),
    );
    assert(
      errors.some((args) =>
        String(args[0]).includes("SUCCESS CALLBACK NOT CREDITABLE")
      ),
      "the anomaly must emit a loud console.error",
    );
  });
}

Deno.test("an unpersisted fee success anomaly is retryable, never acknowledged", async () => {
  const fake = fakeSupabase({ webhookInsertError: { message: "write down" } });
  await assertRejects(
    () =>
      processCallback(
        fake.client,
        callback("absent"),
        "196.201.214.200",
        undefined,
        TENANT,
      ),
    RetryableMpesaSettlementError,
    "Unable to persist uncreditable success callback",
  );
  assertEquals(fake.payment.status, "pending");
});

Deno.test("subscription ResultCode 0 with valid matching metadata settles atomically", async () => {
  const fake = fakeSupabase({
    includePayment: false,
    includeSubscription: true,
  });

  await processCallback(
    fake.client,
    callback("valid"),
    "196.201.214.200",
    undefined,
    TENANT,
  );

  assertEquals(fake.subscriptionPayment.status, "completed");
  assertEquals(
    fake.settlementCalls.filter((call) => call.kind === "subscription").length,
    1,
  );
});

Deno.test("subscription ResultCode 0 quarantines captured cash when the provider amount differs", async () => {
  const fake = fakeSupabase({
    includePayment: false,
    includeSubscription: true,
  });

  await processCallback(
    fake.client,
    callback("mismatched_amount"),
    "196.201.214.200",
    undefined,
    TENANT,
  );

  assertEquals(fake.subscriptionPayment.status, "refund_required");
  assertEquals(
    fake.settlementCalls.some((call) => call.kind === "subscription"),
    true,
  );
  assertEquals(fake.settlementCalls[0].provider_amount, "999.00");
  assertEquals(fake.settlementCalls[0].provider_currency, "KES");
});

Deno.test("fee ResultCode 0 quarantines mismatched captured cash without crediting an invoice", async () => {
  const fake = fakeSupabase();

  await processCallback(
    fake.client,
    callback("mismatched_amount"),
    "196.201.214.200",
    undefined,
    TENANT,
  );

  assertEquals(fake.payment.status, "completed");
  assertEquals(fake.payment.invoice_id, null);
  assertEquals(fake.payment.metadata?.needs_review, true);
  assertEquals(
    fake.payment.metadata?.review_reason,
    "provider_payment_amount_mismatch",
  );
  assertEquals(fake.settlementCalls.length, 1);
  assertEquals(fake.settlementCalls[0].provider_amount, "999.00");
  assertEquals(fake.settlementCalls[0].provider_currency, "KES");
});

for (
  const metadataMode of [
    "absent",
    "null",
    "empty",
    "amount_without_receipt",
    "zero_amount",
    "negative_amount",
    "duplicate_conflicting",
  ] as const
) {
  Deno.test(`subscription ResultCode 0 with ${metadataMode} metadata stays pending and unsettled`, async () => {
    const fake = fakeSupabase({
      includePayment: false,
      includeSubscription: true,
    });

    await assertRejects(
      () =>
        processCallback(
          fake.client,
          callback(metadataMode),
          "196.201.214.200",
          undefined,
          TENANT,
        ),
      RetryableMpesaSettlementError,
      "lacks exact CallbackMetadata",
    );

    assertEquals(fake.subscriptionPayment.status, "pending");
    assertEquals(
      fake.settlementCalls.some((call) => call.kind === "subscription"),
      false,
    );
    assertEquals(fake.webhookLogs.length, 1);
    assertEquals(fake.webhookLogs[0].status, "error");
  });
}

Deno.test("an unpersisted subscription success anomaly is retryable, never acknowledged", async () => {
  const fake = fakeSupabase({
    includePayment: false,
    includeSubscription: true,
    webhookInsertError: { message: "write down" },
  });
  await assertRejects(
    () =>
      processCallback(
        fake.client,
        callback("empty"),
        "196.201.214.200",
        undefined,
        TENANT,
      ),
    RetryableMpesaSettlementError,
    "Unable to persist uncreditable success callback",
  );
  assertEquals(fake.subscriptionPayment.status, "pending");
});

Deno.test("captured success with no owned M-Pesa target is retryable on every delivery", async () => {
  const fake = fakeSupabase({
    includePayment: false,
    includeSubscription: false,
  });
  for (let delivery = 0; delivery < 2; delivery += 1) {
    await assertRejects(
      () =>
        processCallback(
          fake.client,
          callback("valid"),
          "196.201.214.200",
          undefined,
          TENANT,
        ),
      RetryableMpesaSettlementError,
      "has no owned local settlement target",
    );
  }
  assertEquals(fake.settlementCalls.length, 0);
  assertEquals(fake.webhookLogs.length, 0);
});

Deno.test("captured success cannot claim a same-reference foreign-provider row", async () => {
  const fake = fakeSupabase({ paymentMethod: "airtel" });
  for (let delivery = 0; delivery < 2; delivery++) {
    await assertRejects(
      () =>
        processCallback(
          fake.client,
          callback("valid"),
          "196.201.214.200",
          undefined,
          TENANT,
        ),
      RetryableMpesaSettlementError,
      "has no owned local settlement target",
    );
  }
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.updates.length, 0);
  assertEquals(fake.settlementCalls.length, 0);
});

Deno.test("failed callback cannot transition or attribute a foreign-provider collision", async () => {
  const fake = fakeSupabase({ paymentMethod: "airtel" });
  for (const resultCode of [1032, 1]) {
    await processCallback(
      fake.client,
      failedCallback(resultCode),
      "196.201.214.200",
      undefined,
      TENANT,
    );
  }
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.updates.length, 0);
  assertEquals(fake.settlementCalls.length, 0);
  assertEquals(fake.webhookLogs.length, 2);
  // The caller always supplies the tenant the local binding returned, and the
  // non-mpesa row is never matched, so the log carries only that bound tenant.
  assertEquals(
    fake.webhookLogs.every((row) => row.tenant_id === TENANT),
    true,
  );
});

Deno.test("concurrent ResultCode 0 replays still produce exactly one invoice credit", async () => {
  const fake = fakeSupabase();

  await Promise.all([
    processCallback(
      fake.client,
      callback("valid"),
      "196.201.214.200",
      undefined,
      TENANT,
    ),
    processCallback(
      fake.client,
      callback("valid"),
      "196.201.214.200",
      undefined,
      TENANT,
    ),
  ]);

  assertEquals(fake.payment.status, "completed");
  // The claim is the canonical settlement RPC (two competing calls, asserted
  // below); each winner/loser then writes ONLY the receipt reference, guarded
  // by the tenant and by status='completed' so it can never touch a pending row.
  assertEquals(fake.updates.length, 2);
  for (const attempt of fake.updates) {
    assertEquals(Object.keys(attempt.values).sort(), [
      "receipt_number",
      "updated_at",
    ]);
    assertEquals(attempt.filters, [
      ["id", "payment-1"],
      ["tenant_id", TENANT],
      ["status", "completed"],
    ]);
  }
  assertEquals(
    fake.settlementCalls.filter((call) => call.kind === "fee").length,
    2,
  );
  assertEquals(fake.feeSettlementClaims, 1);
});

Deno.test("fee lookup errors are retryable and never fall through as no matching payment", async () => {
  const fake = fakeSupabase({
    paymentLookupError: { message: "connection reset" },
  });

  await assertRejects(
    () =>
      processCallback(
        fake.client,
        callback("valid"),
        "196.201.214.200",
        undefined,
        TENANT,
      ),
    RetryableMpesaSettlementError,
    "payments pending lookup failed",
  );
  assertEquals(fake.settlementCalls.length, 0);
});

Deno.test("subscription lookup errors are retryable and never ACK as an unknown payment", async () => {
  const fake = fakeSupabase({
    includePayment: false,
    subscriptionLookupError: { message: "connection reset" },
  });

  await assertRejects(
    () =>
      processCallback(
        fake.client,
        callback("valid"),
        "196.201.214.200",
        undefined,
        TENANT,
      ),
    RetryableMpesaSettlementError,
    "subscription_payments pending lookup failed",
  );
  assertEquals(fake.settlementCalls.length, 0);
});

Deno.test("a resolved callback-log insert error is surfaced instead of ACKed", async () => {
  const fake = fakeSupabase({
    webhookInsertError: { message: "webhook log unavailable" },
  });

  await assertRejects(
    () =>
      processCallback(
        fake.client,
        callback("valid"),
        "196.201.214.200",
        undefined,
        TENANT,
      ),
    RetryableMpesaSettlementError,
    "webhook_logs insert failed",
  );
});

Deno.test("a duplicate callback-log event is an idempotent success", async () => {
  const fake = fakeSupabase({
    webhookInsertError: { code: "23505", message: "duplicate event" },
  });

  await processCallback(
    fake.client,
    callback("valid"),
    "196.201.214.200",
    undefined,
    TENANT,
  );
  assertEquals(fake.payment.status, "completed");
});
