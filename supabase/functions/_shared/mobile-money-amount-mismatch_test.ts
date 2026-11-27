import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  hasAuthenticatedAmountMismatch,
  quarantineAuthenticatedAmountMismatch,
} from "./mobile-money-payment-state.ts";

type Write = {
  table: string;
  values: Record<string, unknown>;
  filters?: Array<[string, unknown]>;
};

function fakeClient(options: {
  logError?: unknown;
  transitionError?: unknown;
} = {}) {
  const writes: Write[] = [];
  return {
    writes,
    client: {
      from(table: string) {
        return {
          insert(values: Record<string, unknown>) {
            writes.push({ table, values });
            return Promise.resolve({ error: options.logError ?? null });
          },
          update(values: Record<string, unknown>) {
            const write: Write = { table, values, filters: [] };
            writes.push(write);
            const mutation = {
              eq(column: string, value: unknown) {
                write.filters!.push([column, value]);
                return mutation;
              },
              select(_columns: string) {
                return mutation;
              },
              maybeSingle() {
                return Promise.resolve({
                  data: options.transitionError ? null : { id: "payment-1" },
                  error: options.transitionError ?? null,
                });
              },
            };
            return mutation;
          },
        };
      },
    },
  };
}

Deno.test("authenticated fee cash is quarantined as completed and unallocated, never failed", async () => {
  const fake = fakeClient();
  const result = await quarantineAuthenticatedAmountMismatch(fake.client, {
    table: "payments",
    paymentId: "payment-1",
    tenantId: "tenant-1",
    invoiceId: "invoice-1",
    provider: "mtn",
    eventReference: "request-1",
    providerReference: "receipt-1",
    expectedAmount: "100.00",
    callbackAmount: "75.00",
    existingMetadata: { request_origin: "portal" },
    occurredAt: "2026-08-10T10:00:00.000Z",
  });

  assertEquals(result.state, "updated");
  assertEquals(fake.writes[0], {
    table: "webhook_logs",
    values: {
      tenant_id: "tenant-1",
      provider: "mtn",
      event_type: "authenticated_amount_mismatch",
      event_id: "payment-1:amount-mismatch",
      payload: {
        payment_id: "payment-1",
        payment_table: "payments",
        expected_amount: "100.00",
        callback_amount: "75.00",
        event_reference: "request-1",
        provider_reference: "receipt-1",
      },
      status: "review_required",
      processed_at: "2026-08-10T10:00:00.000Z",
    },
  });
  assertEquals(fake.writes[1], {
    table: "payments",
    values: {
      status: "completed",
      invoice_id: null,
      amount: "75.00",
      metadata: {
        request_origin: "portal",
        needs_review: true,
        review_reason: "authenticated_amount_mismatch",
        original_invoice_id: "invoice-1",
        expected_amount: "100.00",
        callback_amount: "75.00",
        provider: "mtn",
        provider_reference: "receipt-1",
      },
      updated_at: "2026-08-10T10:00:00.000Z",
    },
    filters: [
      ["id", "payment-1"],
      ["tenant_id", "tenant-1"],
      ["status", "pending"],
    ],
  });
});

Deno.test("authenticated subscription mismatch enters the explicit refund queue", async () => {
  const fake = fakeClient();
  await quarantineAuthenticatedAmountMismatch(fake.client, {
    table: "subscription_payments",
    paymentId: "payment-1",
    tenantId: "tenant-1",
    invoiceId: "invoice-1",
    provider: "airtel",
    eventReference: "request-1",
    providerReference: "airtel-receipt-1",
    expectedAmount: 500,
    callbackAmount: 450,
    occurredAt: "2026-08-10T10:00:00.000Z",
  });

  assertEquals(fake.writes[1].values, {
    status: "refund_required",
    amount: "450.00",
    processed_at: "2026-08-10T10:00:00.000Z",
    updated_at: "2026-08-10T10:00:00.000Z",
  });
  assertEquals(
    (fake.writes[0].values.payload as Record<string, unknown>)
      .provider_reference,
    "airtel-receipt-1",
  );
});

Deno.test("an audit-write outage leaves the payment pending for provider retry", async () => {
  const fake = fakeClient({ logError: { message: "database unavailable" } });
  const result = await quarantineAuthenticatedAmountMismatch(fake.client, {
    table: "payments",
    paymentId: "payment-1",
    tenantId: "tenant-1",
    invoiceId: "invoice-1",
    provider: "mpesa",
    eventReference: "request-1",
    providerReference: "receipt-1",
    expectedAmount: 100,
    callbackAmount: 75,
  });

  assertEquals(result.state, "retryable-error");
  assertEquals(fake.writes.length, 1);
});

Deno.test("a retry after an ambiguous audit commit can finish quarantine", async () => {
  const fake = fakeClient({ logError: { code: "23505" } });
  const result = await quarantineAuthenticatedAmountMismatch(fake.client, {
    table: "payments",
    paymentId: "payment-1",
    tenantId: "tenant-1",
    invoiceId: "invoice-1",
    provider: "mpesa",
    eventReference: "request-1",
    providerReference: "receipt-1",
    expectedAmount: 100,
    callbackAmount: 75,
  });

  assertEquals(result.state, "updated");
  assertEquals(fake.writes.length, 2);
});

Deno.test("the mismatch predicate quarantines one-cent differences and unusable proof", () => {
  assert(hasAuthenticatedAmountMismatch(100, 100.01));
  assert(hasAuthenticatedAmountMismatch(100, 100.02));
  assert(hasAuthenticatedAmountMismatch(100, undefined));
  assert(hasAuthenticatedAmountMismatch(null, 100));
  assert(hasAuthenticatedAmountMismatch("", 100));
  assert(hasAuthenticatedAmountMismatch(100, "not-a-number"));
  assert(!hasAuthenticatedAmountMismatch("100.00", 100));
  assert(!hasAuthenticatedAmountMismatch("100.0", "100.00"));
});

Deno.test("all provider fee and subscription branches use canonical locked settlement", async () => {
  // Each read names its file literally: the behavioural-proof gate resolves
  // only literal URL spellings, not templates over a computed file list. The
  // mpesa handler keeps its settlement helpers in settlement.ts beside
  // index.ts; the check covers both files of the same function.
  const sources: Record<string, string> = {
    mpesa: (await Promise.all([
      Deno.readTextFile(new URL("../mpesa-webhook/index.ts", import.meta.url)),
      Deno.readTextFile(
        new URL("../mpesa-webhook/settlement.ts", import.meta.url),
      ),
    ])).join("\n"),
    airtel: await Deno.readTextFile(
      new URL("../airtel-webhook/index.ts", import.meta.url),
    ),
    mtn: await Deno.readTextFile(
      new URL("../mtn-webhook/index.ts", import.meta.url),
    ),
  };
  for (const provider of ["mpesa", "airtel", "mtn"]) {
    const source = sources[provider];
    assertEquals(
      (source.match(/settleMobileMoneyFeePayment\(/g)?.length ?? 0) >= 1,
      true,
      `${provider} must delegate fee provider truth to canonical settlement`,
    );
    assertEquals(
      (source.match(/settleMobileMoneySubscriptionPayment\(/g)?.length ?? 0) >=
        1,
      true,
      `${provider} must delegate subscription provider truth to canonical settlement`,
    );
  }

  for (const provider of ["airtel", "mtn"]) {
    const source = await Deno.readTextFile(
      new URL(`../${provider}-webhook/index.ts`, import.meta.url),
    );
    assert(
      source.includes(
        '.in("status", ["completed", "failed", "refund_required"])',
      ),
      `${provider} must recognize refund_required as terminal on replay`,
    );
    assert(
      /status:\s*["']failed["']/.test(source),
      `${provider} must still record an authenticated provider failure as failed`,
    );
  }
});
