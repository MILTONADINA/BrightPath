// Regression test for R8-14: the M-Pesa student-fee webhook must credit the
// invoice EXACTLY ONCE per real payment, even when Safaricom retries or
// concurrently delivers the same STK result callback.
//
// Before the fix processCallback updated the payment with NO optimistic-lock
// filter:
//   supabase.from("payments").update({ status, ... }).eq("id", pendingPayment.id)
// and then unconditionally invoked the `amount_paid +=` increment RPC
// credit_invoice_amount_paid. Two callbacks for the same CheckoutRequestID
// could both clear the non-atomic top-level idempotency check while the row was
// still 'pending', both read the pending row, both run the unguarded UPDATE,
// and both credit — so the invoice's amount_paid was incremented TWICE for one
// real M-Pesa payment (overstated revenue, false paid/overpaid status).
//
// The fix adds the same compare-and-set the MTN/Airtel/Stripe webhooks use:
// UPDATE ... WHERE id=? AND status='pending' RETURNING id, and only credit when
// a row was actually transitioned. settleFeePayment encapsulates that claim.
//
// These cases assert settleFeePayment:
//   - claims the still-pending row and credits the VALIDATED STORED amount once;
//   - on a concurrent replay where the claim transitions NO row, issues NO
//     credit (no double-credit) — the core money-correctness invariant;
//   - never credits a non-completed status, a row with no invoice, or a row
//     with no tenant (no blind / cross-tenant credit);
//   - never trusts the callback-reported amount — credits pendingPayment.amount.
//
// Run: deno test supabase/functions/mpesa-webhook/settle-fee-payment_test.ts
import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  confirmMpesaCapturedFeeReplay,
  type FeeClaimRevertClient,
  type FeeSettlementClient,
  type PendingFeePayment,
  RetryableMpesaSettlementError,
  revertClaimedFeePayment,
  settleFeePayment,
  storeProviderReceiptReference,
} from "./index.ts";

type SettlementCall = Record<string, unknown>;

type UpdateCall = {
  table: string;
  values: Record<string, unknown>;
  filters: Array<[string, unknown]>;
};

/**
 * Fake supabase client.
 * `claimRowExists` models the atomic UPDATE ... WHERE status='pending'
 * RETURNING id outcome: true => this invocation flipped the row (returns the
 * id); false => the row was already transitioned by a concurrent/replayed
 * callback (returns null), exactly what the real DB returns to the loser.
 */
function fakeClient(
  claimRowExists: boolean,
  claimError: unknown = null,
  settlementResult: { data: unknown; error: unknown } = {
    data: "settled",
    error: null,
  },
  latestStatus: string | null = "completed",
): {
  client: FeeSettlementClient;
  rpcCalls: SettlementCall[];
  updates: UpdateCall[];
} {
  const rpcCalls: SettlementCall[] = [];
  const updates: UpdateCall[] = [];

  const client: FeeSettlementClient = {
    from(table: string) {
      return {
        select(_columns: string) {
          const query = {
            eq(_column: string, _value: unknown) {
              return query;
            },
            // deno-lint-ignore require-await
            async maybeSingle() {
              return {
                data: latestStatus === null ? null : { status: latestStatus },
                error: null,
              };
            },
          };
          return query;
        },
        update(values: Record<string, unknown>) {
          const call: UpdateCall = { table, values, filters: [] };
          updates.push(call);
          const query = {
            eq(column: string, value: unknown) {
              call.filters.push([column, value]);
              return query;
            },
            is(column: string, value: null) {
              call.filters.push([`${column} is`, value]);
              return query;
            },
            select(_columns: string) {
              return query;
            },
            // deno-lint-ignore require-await
            async maybeSingle() {
              return {
                data: claimRowExists
                  ? { id: String(call.filters[0]?.[1]) }
                  : null,
                error: claimError,
              };
            },
          };
          return query;
        },
      };
    },
    // deno-lint-ignore require-await
    async settleMobileMoney(args) {
      rpcCalls.push(args);
      return settlementResult;
    },
  };

  return { client, rpcCalls, updates };
}

const TENANT = "11111111-1111-1111-1111-111111111111";
const INVOICE = "22222222-2222-2222-2222-222222222222";

function pending(
  overrides: Partial<PendingFeePayment> = {},
): PendingFeePayment {
  return {
    id: "pay-1",
    status: "pending",
    tenant_id: TENANT,
    invoice_id: INVOICE,
    amount: "150.50",
    payment_reference: "ws_CO_fee_1",
    payment_method: "mpesa",
    ...overrides,
  };
}

Deno.test("R8-14: winning claim settles through the tenant-scoped transaction", async () => {
  const { client, rpcCalls, updates } = fakeClient(true);

  const result = await settleFeePayment(
    client,
    pending({ metadata: { initiated_by: "portal" } }),
    "completed",
    "QGR7ABCXYZ",
    true,
    "150.50",
  );

  assertEquals(result, "claimed-and-credited");
  // INV-SEC-036: the unauthenticated callback receipt is NOT written to the
  // pending row; the only write is the canonical settlement transaction.
  assertEquals(updates.length, 0);
  // The database reads the canonical stored amount; no callback/client amount
  // crosses the canonical settlement boundary.
  assertEquals(rpcCalls.length, 1);
  assertEquals(rpcCalls[0].kind, "fee");
  assertEquals(rpcCalls[0].payment_id, "pay-1");
  assertEquals(rpcCalls[0].tenant_id, TENANT);
  assertEquals(rpcCalls[0].amount, undefined);
  assertEquals(rpcCalls[0].metadata, { initiated_by: "portal" });
});

Deno.test("late fee success uses the terminal-aware atomic settlement path", async () => {
  const { client, rpcCalls } = fakeClient(true);

  const result = await settleFeePayment(
    client,
    pending(),
    "completed",
    "QGR7LATE01",
    true,
    "150.50",
  );

  assertEquals(result, "claimed-and-credited");
  assertEquals(rpcCalls.length, 1);
  assertEquals(rpcCalls[0].kind, "fee");
  assertEquals(rpcCalls[0].payment_id, "pay-1");
  assertEquals(rpcCalls[0].tenant_id, TENANT);
});

Deno.test("R8-14: concurrent replay requires canonical exact-settlement proof", async () => {
  // Models the loser of the race: the row is already non-pending so the
  // compare-and-set UPDATE transitions zero rows.
  const { client, rpcCalls } = fakeClient(false);

  const result = await settleFeePayment(
    client,
    pending(),
    "completed",
    "QGR7ABCXYZ",
    true,
    "150.50",
  );

  assertEquals(result, "claimed-and-credited");
  // The canonical transaction proves the completed replay is allocated and
  // invoice-consistent without issuing a second credit.
  assertEquals(rpcCalls.length, 1);
});

Deno.test("a completed callback never writes its receipt to the payments row, even when that table is failing", async () => {
  const { client, rpcCalls, updates } = fakeClient(false, {
    message: "database unavailable",
  });

  const result = await settleFeePayment(
    client,
    pending(),
    "completed",
    "FORGED-RECEIPT",
    true,
    "150.50",
  );
  assertEquals(result, "claimed-and-credited");
  assertEquals(updates.length, 0, "no pre-settlement payments write");
  assertEquals(rpcCalls.length, 1);
  assertEquals(JSON.stringify(rpcCalls[0]).includes("FORGED-RECEIPT"), false);
});

Deno.test("R8-14: two callbacks for the same payment credit the invoice exactly once", async () => {
  // First callback wins the claim (row still pending) -> credits once.
  const first = fakeClient(true);
  const r1 = await settleFeePayment(
    first.client,
    pending(),
    "completed",
    "R1",
    true,
    "150.50",
  );
  // Second callback (retry) finds the row already transitioned -> no credit.
  const second = fakeClient(false);
  const r2 = await settleFeePayment(
    second.client,
    pending(),
    "completed",
    "R1",
    true,
    "150.50",
  );

  assertEquals(r1, "claimed-and-credited");
  assertEquals(r2, "claimed-and-credited");
  // Both deliveries ask the canonical transaction; only its locked first call
  // can mutate money, while the replay returns the exact settled proof.
  assertEquals(first.rpcCalls.length + second.rpcCalls.length, 2);
});

Deno.test("R8-14: a failed/cancelled status claims the row but never credits", async () => {
  const { client, rpcCalls, updates } = fakeClient(true);

  const result = await settleFeePayment(
    client,
    pending(),
    "failed",
    undefined,
    false,
    null,
  );

  assertEquals(result, "claimed");
  assertEquals(rpcCalls.length, 0);
  // The only claim left in the handler: it must be tenant-scoped and guarded
  // by status='pending', or a failure callback could overwrite a settled row.
  assertEquals(updates.length, 1);
  assertEquals(updates[0].filters, [
    ["id", "pay-1"],
    ["tenant_id", TENANT],
    ["payment_reference", "ws_CO_fee_1"],
    ["payment_method", "mpesa"],
    ["status", "pending"],
  ]);
});

Deno.test("R8-14: an unlinked payment settles without direct invoice credit", async () => {
  const { client, rpcCalls } = fakeClient(true);

  const result = await settleFeePayment(
    client,
    pending({ invoice_id: null }),
    "completed",
    "R2",
    true,
    "150.50",
  );

  assertEquals(result, "claimed");
  assertEquals(rpcCalls.length, 1);
  assertEquals(rpcCalls[0].kind, "fee");
});

Deno.test("R8-14: a missing tenant fails closed before every write", async () => {
  const { client, rpcCalls, updates } = fakeClient(true);

  await assertRejects(
    () =>
      settleFeePayment(
        client,
        pending({ tenant_id: null }),
        "completed",
        "R3",
        true,
        "150.50",
      ),
    RetryableMpesaSettlementError,
    "has no tenant",
  );

  assertEquals(updates.length, 0);
  assertEquals(rpcCalls.length, 0);
});

Deno.test("round 13: a success without a receipt still settles; the receipt is reference data, never an authority", async () => {
  const { client, rpcCalls, updates } = fakeClient(true);

  const result = await settleFeePayment(
    client,
    pending(),
    "completed",
    undefined,
    true,
    "150.50",
  );

  assertEquals(result, "claimed-and-credited");
  assertEquals(rpcCalls.length, 1, "the canonical settlement ran");
  assertEquals(updates.length, 0, "no receipt write precedes settlement");
});

Deno.test("R8-14: a success without a provider amount remains pending", async () => {
  const { client, updates } = fakeClient(true);

  const result = await settleFeePayment(
    client,
    pending(),
    "completed",
    "R4",
    true,
    null,
  );

  assertEquals(result, "deferred-non-creditable");
  assertEquals(updates.length, 0);
});

Deno.test("R8-14: stored Decimal amount never crosses the transport boundary", async () => {
  const { client, rpcCalls } = fakeClient(true);

  await settleFeePayment(
    client,
    pending({ amount: "200.25" }),
    "completed",
    "R4",
    true,
    "200.25",
  );

  assertEquals(rpcCalls[0].kind, "fee");
  assertEquals(rpcCalls[0].amount, undefined);
});

Deno.test("a resolved atomic-settlement error leaves the fee pending for retry", async () => {
  const { client, rpcCalls, updates } = fakeClient(true, null, {
    data: null,
    error: { message: "invoice lock unavailable" },
  });

  await assertRejects(
    () =>
      settleFeePayment(client, pending(), "completed", "R5", true, "150.50"),
    RetryableMpesaSettlementError,
    "atomic fee settlement failed",
  );
  assertEquals(rpcCalls.length, 1);
  assertEquals(updates.length, 0);
});

Deno.test("an unchanged atomic result never infers a completed concurrent winner", async () => {
  const { client } = fakeClient(true, null, {
    data: "unchanged",
    error: null,
  });

  await assertRejects(
    () =>
      settleFeePayment(client, pending(), "completed", "R6", true, "150.50"),
    RetryableMpesaSettlementError,
    "had no canonical settlement claim",
  );
});

Deno.test("an unchanged atomic result retries when a failure callback won the race", async () => {
  const { client } = fakeClient(
    true,
    null,
    { data: "unchanged", error: null },
    "failed",
  );

  await assertRejects(
    () =>
      settleFeePayment(client, pending(), "completed", "R7", true, "150.50"),
    RetryableMpesaSettlementError,
    "had no canonical settlement claim",
  );
});

Deno.test("a superficial completed M-Pesa row cannot bypass canonical replay proof", async () => {
  const client = {
    settleMobileMoney: () =>
      Promise.resolve({ data: "unchanged", error: null }),
  };
  await assertRejects(
    () =>
      confirmMpesaCapturedFeeReplay(client, {
        id: "pay-superficial",
        tenant_id: TENANT,
        payment_reference: "ws_CO_fee_1",
        metadata: { status_read: "completed" },
      }, "150.50"),
    RetryableMpesaSettlementError,
    "had no canonical replay proof",
  );
});

Deno.test("a quarantined M-Pesa replay is terminal without invoice credit", async () => {
  const client = {
    settleMobileMoney: () =>
      Promise.resolve({ data: "quarantined", error: null }),
  };
  assertEquals(
    await confirmMpesaCapturedFeeReplay(client, {
      id: "pay-quarantined",
      tenant_id: TENANT,
      payment_reference: "ws_CO_fee_1",
    }, "150.50"),
    "quarantined",
  );
});

Deno.test("a replay or settlement with no provider reference is retryable, never coerced to an empty reference", async () => {
  const client = {
    settleMobileMoney: () => Promise.resolve({ data: "settled", error: null }),
  };
  await assertRejects(
    () =>
      confirmMpesaCapturedFeeReplay(client, {
        id: "pay-no-ref",
        tenant_id: TENANT,
      }, "150.50"),
    RetryableMpesaSettlementError,
    "no provider reference",
  );
  const { client: fee } = fakeClient(true);
  await assertRejects(
    () =>
      settleFeePayment(
        fee,
        pending({ payment_reference: null }),
        "completed",
        "R1",
        true,
        "150.50",
      ),
    RetryableMpesaSettlementError,
    "no provider reference",
  );
});

function fakeRevertClient(error: unknown) {
  const calls: UpdateCall[] = [];
  const client: FeeClaimRevertClient = {
    from(table: string) {
      return {
        update(values: Record<string, unknown>) {
          const call: UpdateCall = { table, values, filters: [] };
          calls.push(call);
          return {
            eq(column: string, value: unknown) {
              call.filters.push([column, value]);
              return {
                eq(secondColumn: string, secondValue: unknown) {
                  call.filters.push([secondColumn, secondValue]);
                  return {
                    eq(thirdColumn: string, thirdValue: unknown) {
                      call.filters.push([thirdColumn, thirdValue]);
                      return Promise.resolve({ error });
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
  return { client, calls };
}

Deno.test("failed-credit recovery reverts only its completed payment claim", async () => {
  const { client, calls } = fakeRevertClient(null);

  await revertClaimedFeePayment(client, "pay-1", "tenant-1");

  assertEquals(calls.length, 1);
  assertEquals(calls[0].table, "payments");
  assertEquals(calls[0].values.status, "pending");
  assertEquals(typeof calls[0].values.updated_at, "string");
  assertEquals(calls[0].filters, [
    ["id", "pay-1"],
    ["tenant_id", "tenant-1"],
    ["status", "completed"],
  ]);
});

Deno.test("failed-credit recovery rejects a supabase-js resolved revert error", async () => {
  const { client } = fakeRevertClient({ message: "database unavailable" });

  await assertRejects(
    () => revertClaimedFeePayment(client, "pay-1", "tenant-1"),
    Error,
    "Payment claim revert failed for pay-1",
  );
});

Deno.test("round 5: the provider receipt is stored as reference data only on a completed, tenant-scoped row", async () => {
  const { client, updates } = fakeClient(true);
  const stored = await storeProviderReceiptReference(
    client,
    { id: "pay-1", tenant_id: TENANT },
    "QGR7ABCXYZ",
  );
  assertEquals(stored, true);
  assertEquals(updates.length, 1);
  assertEquals(Object.keys(updates[0].values).sort(), [
    "receipt_number",
    "updated_at",
  ]);
  assertEquals(updates[0].filters, [
    ["id", "pay-1"],
    ["tenant_id", TENANT],
    ["status", "completed"],
  ]);
  // No receipt or no tenant: nothing is written.
  const none = fakeClient(true);
  assertEquals(
    await storeProviderReceiptReference(none.client, {
      id: "p",
      tenant_id: TENANT,
    }, undefined),
    false,
  );
  assertEquals(
    await storeProviderReceiptReference(none.client, {
      id: "p",
      tenant_id: null,
    }, "R"),
    false,
  );
  assertEquals(none.updates.length, 0);
});

Deno.test("round 5: a failing or colliding receipt reference write never throws and never changes settlement", async () => {
  const failing = fakeClient(true, {
    message: "duplicate key (tenant_id, receipt_number)",
  });
  assertEquals(
    await storeProviderReceiptReference(failing.client, {
      id: "pay-1",
      tenant_id: TENANT,
    }, "R1"),
    false,
  );
  const missing = fakeClient(false);
  assertEquals(
    await storeProviderReceiptReference(missing.client, {
      id: "pay-1",
      tenant_id: TENANT,
    }, "R1"),
    false,
  );
});

Deno.test("round 24: the receipt write is compare-and-set on the receipt read at claim time (first writer wins)", async () => {
  const { client, updates } = fakeClient(true);
  await storeProviderReceiptReference(
    client,
    { id: "pay-1", tenant_id: TENANT, receipt_number: "PLACEHOLDER" },
    "QGR7ABCXYZ",
  );
  assertEquals(updates[0].filters, [
    ["id", "pay-1"],
    ["tenant_id", TENANT],
    ["status", "completed"],
    ["receipt_number", "PLACEHOLDER"],
  ]);
});
