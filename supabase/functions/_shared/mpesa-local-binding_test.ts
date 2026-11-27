// Binding of a provider-confirmed callback to the stored payment (INV-SEC-036).
import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  bindCallbackToLocalPayment,
  MpesaLocalLookupError,
  RESOLUTION_SCAN_LIMIT,
} from "./mpesa-local-binding.ts";
import { createFakeDb, type Row } from "../mpesa-webhook/test-support.ts";

const CHECKOUT = "ws_CO_1";
const row = (overrides: Row = {}): Row => ({
  id: "p-1",
  tenant_id: "tenant-a",
  payment_reference: CHECKOUT,
  payment_method: "mpesa",
  amount: "150.50",
  currency: "KES",
  ...overrides,
});
const MERCHANT = "merchant-1";
const facts = (amount: string | null, resultCode = 0) => ({
  checkoutRequestId: CHECKOUT,
  merchantRequestId: MERCHANT,
  resultCode,
  amount,
});
/** The server-authored initiation identity a genuine fee row carries. */
const initiated = {
  metadata: { provider_outcome: "accepted", merchant_request_id: MERCHANT },
};

Deno.test("matching amount binds a fee payment, a subscription payment, or nothing", async () => {
  const fee = createFakeDb({ payments: [row()] });
  assertEquals(await bindCallbackToLocalPayment(fee.client, facts("150.50")), {
    kind: "bound",
    flow: "fee",
    tenantId: "tenant-a",
    paymentId: "p-1",
    storedAmount: "150.50",
  });
  const sub = createFakeDb({ subscription_payments: [row()] });
  assertEquals(await bindCallbackToLocalPayment(sub.client, facts("150.50")), {
    kind: "bound",
    flow: "subscription",
    tenantId: "tenant-a",
    paymentId: "p-1",
    storedAmount: "150.50",
  });
  const none = createFakeDb({});
  assertEquals(await bindCallbackToLocalPayment(none.client, facts("150.50")), {
    kind: "bound",
    flow: "none",
    tenantId: null,
    paymentId: null,
    storedAmount: null,
  });
});

Deno.test("a different amount, currency or missing tenant is a mismatch carrying the stored tenant", async () => {
  const cases: [Row, string, string | null][] = [
    [row({ amount: "100.00" }), "amount", "tenant-a"],
    [row({ amount: null }), "amount", "tenant-a"],
    [row({ currency: "USD" }), "currency", "tenant-a"],
    [row({ currency: null }), "null currency (round 20)", "tenant-a"],
    [row({ tenant_id: null }), "tenant", null],
    [row({ tenant_id: "" }), "tenant", null],
  ];
  for (const [stored, word, tenant] of cases) {
    const db = createFakeDb({ payments: [stored] });
    const result = await bindCallbackToLocalPayment(db.client, facts("150.50"));
    assertEquals(result.kind, "mismatch", word);
    assertEquals(result.tenantId, tenant);
    assertEquals(db.writes().length, 0, "binding never writes");
  }
});

Deno.test("amount is compared only for a success callback that carries one", async () => {
  const db = createFakeDb({ payments: [row({ amount: "100.00" })] });
  assertEquals(
    (await bindCallbackToLocalPayment(db.client, facts(null, 0))).kind,
    "bound",
    "no callback amount: existing anomaly path handles it",
  );
  assertEquals(
    (await bindCallbackToLocalPayment(db.client, facts(null, 1032))).kind,
    "bound",
    "failure callbacks carry no amount",
  );
});

Deno.test("a reference stored by two tenants is a tenant-less mismatch, not a retry loop", async () => {
  const twice = createFakeDb({
    payments: [row(), row({ id: "p-2", tenant_id: "tenant-b" })],
  });
  assertEquals(
    await bindCallbackToLocalPayment(twice.client, facts("150.50")),
    {
      kind: "mismatch",
      reason: "reference matches more than one stored payment",
      tenantId: null,
    },
  );
  assertEquals(twice.writes().length, 0);
});

Deno.test("a failing lookup is a retryable error, never a verdict", async () => {
  const broken = {
    from: () => {
      const q = {
        eq: () => q,
        limit: () => q,
        then: <T>(resolve: (v: unknown) => T) =>
          Promise.resolve({ data: null, error: { message: "down" } }).then(
            resolve,
          ),
      };
      return { select: () => q };
    },
  };
  await assertRejects(
    () => bindCallbackToLocalPayment(broken, facts("150.50")),
    MpesaLocalLookupError,
    "down",
  );
});

Deno.test("a reference present in BOTH payment tables is a tenant-less mismatch, never checked against one row and settled on the other", async () => {
  const both = createFakeDb({
    payments: [row({ amount: "150.50" })],
    subscription_payments: [row({ id: "s-1", amount: "999.00" })],
  });
  assertEquals(
    await bindCallbackToLocalPayment(both.client, facts("150.50")),
    {
      kind: "mismatch",
      reason: "reference matches both payments and subscription_payments",
      tenantId: null,
    },
  );
  assertEquals(both.writes().length, 0);
});

Deno.test("the binding reports the STORED amount in canonical form, not the callback's spelling", async () => {
  const db = createFakeDb({ payments: [row({ amount: "150.5" })] });
  const result = await bindCallbackToLocalPayment(db.client, facts("150.50"));
  assertEquals(result.kind, "bound");
  if (result.kind === "bound") assertEquals(result.storedAmount, "150.50");
});

const alias = (reservationId: string, tenantId = "tenant-a") => ({
  provider: "mpesa-reference-handoff",
  event_id: CHECKOUT,
  payload: {
    reservation_id: reservationId,
    tenant_id: tenantId,
    invoice_id: "inv-1",
    local_reference: "mpesa-reservation:x",
    checkout_request_id: CHECKOUT,
  },
});

Deno.test("a row planted by another tenant cannot hijack or block the genuine payment: only the server-authored initiation identity binds (round 23)", async () => {
  const planted = (id: string, tenant: string, status: string) =>
    row({ id, tenant_id: tenant, status });
  const genuine = (status: string) =>
    row({ id: "p-real", status, ...initiated });
  const bound = (flow: "fee" | "subscription", id: string) => ({
    kind: "bound",
    flow,
    tenantId: "tenant-a",
    paymentId: id,
    storedAmount: "150.50",
  });

  // Three planted rows exceed the 2-row probe; identity still finds the row.
  for (const status of ["pending", "completed"]) {
    const sameTable = createFakeDb({
      payments: [
        planted("x-1", "tenant-b", "pending"),
        planted("x-2", "tenant-c", "completed"),
        planted("x-3", "tenant-d", "pending"),
        genuine(status),
      ],
    });
    assertEquals(
      await bindCallbackToLocalPayment(sameTable.client, facts("150.50")),
      bound("fee", "p-real"),
      `genuine ${status} row`,
    );
    assertEquals(sameTable.writes().length, 0);
  }

  // The review's replay: the genuine payment is COMPLETED and a pending row
  // is planted in another tenant. Status must not pick the planted row.
  const replay = createFakeDb({
    payments: [
      planted("planted-pending", "tenant-b", "pending"),
      genuine("completed"),
    ],
  });
  assertEquals(
    await bindCallbackToLocalPayment(replay.client, facts("150.50")),
    bound("fee", "p-real"),
  );

  // Same tenant, another invoice: a completed manual row and the pending one.
  const sameTenant = createFakeDb({
    payments: [
      planted("manual-completed", "tenant-a", "completed"),
      genuine("pending"),
    ],
  });
  assertEquals(
    await bindCallbackToLocalPayment(sameTenant.client, facts("150.50")),
    bound("fee", "p-real"),
  );

  // Planted manual subscription row, genuine fee row.
  const crossTable = createFakeDb({
    payments: [genuine("pending")],
    subscription_payments: [planted("x-4", "tenant-b", "completed")],
  });
  assertEquals(
    await bindCallbackToLocalPayment(crossTable.client, facts("150.50")),
    bound("fee", "p-real"),
  );

  // Genuine subscription row named by the durable alias, planted fee row.
  const reverse = createFakeDb({
    payments: [planted("x-5", "tenant-b", "pending")],
    subscription_payments: [row({ id: "s-real", status: "pending" })],
    webhook_logs: [alias("s-real")],
  });
  assertEquals(
    await bindCallbackToLocalPayment(reverse.client, facts("150.50")),
    bound("subscription", "s-real"),
  );
});

Deno.test("without a provable initiation identity a shared reference is a tenant-less mismatch, whatever the statuses", async () => {
  const cases: Array<[string, Parameters<typeof createFakeDb>[0], Row]> = [
    ["two pending fee rows, no identity", {
      payments: [
        row({ id: "p-1", status: "pending" }),
        row({ id: "p-2", tenant_id: "tenant-b", status: "pending" }),
      ],
    }, {}],
    ["one pending row among completed ones, no identity", {
      payments: [
        row({ id: "p-1", status: "pending" }),
        row({ id: "p-2", tenant_id: "tenant-b", status: "completed" }),
      ],
    }, {}],
    ["identity MerchantRequestID differs", {
      payments: [
        row({ id: "p-1", ...initiated }),
        row({ id: "p-2", tenant_id: "tenant-b" }),
      ],
    }, { merchantRequestId: "merchant-other" }],
    ["identity present on two rows", {
      payments: [
        row({ id: "p-1", ...initiated }),
        row({ id: "p-2", tenant_id: "tenant-b", ...initiated }),
      ],
    }, {}],
    ["accepted outcome is required, not merely the id", {
      payments: [
        row({ id: "p-1", metadata: { merchant_request_id: MERCHANT } }),
        row({ id: "p-2", tenant_id: "tenant-b" }),
      ],
    }, {}],
    ["alias names a different reservation", {
      payments: [row({ id: "x-1", tenant_id: "tenant-b" })],
      subscription_payments: [row({ id: "s-real" })],
      webhook_logs: [alias("s-other")],
    }, {}],
    ["alias names the right id in another tenant", {
      payments: [row({ id: "x-1", tenant_id: "tenant-b" })],
      subscription_payments: [row({ id: "s-real" })],
      webhook_logs: [alias("s-real", "tenant-z")],
    }, {}],
    ["no alias at all for a subscription row", {
      payments: [row({ id: "x-1", tenant_id: "tenant-b" })],
      subscription_payments: [row({ id: "s-real" })],
    }, {}],
  ];
  for (const [label, seed, extra] of cases) {
    const db = createFakeDb(seed);
    const result = await bindCallbackToLocalPayment(db.client, {
      ...facts("150.50"),
      ...extra,
    });
    assertEquals(result.kind, "mismatch", label);
    assertEquals(result.tenantId, null, label);
    assertEquals(db.writes().length, 0, label);
  }
  // A callback with no MerchantRequestID can never match a fee identity.
  const db = createFakeDb({
    payments: [
      row({ id: "p-1", ...initiated }),
      row({ id: "p-2", tenant_id: "tenant-b" }),
    ],
  });
  const { merchantRequestId: _omitted, ...noMerchant } = facts("150.50");
  assertEquals(
    (await bindCallbackToLocalPayment(db.client, noMerchant)).kind,
    "mismatch",
  );
});

Deno.test("a reference held by as many rows as the resolution scan is refused, not guessed", async () => {
  // The genuine row is INSIDE the scan window; the cap alone must refuse it.
  const planted = Array.from(
    { length: RESOLUTION_SCAN_LIMIT - 1 },
    (_, i) => row({ id: `x-${i}`, tenant_id: `tenant-${i}` }),
  );
  const db = createFakeDb({
    payments: [row({ id: "p-real", ...initiated }), ...planted],
  });
  assertEquals(
    (await bindCallbackToLocalPayment(db.client, facts("150.50"))).kind,
    "mismatch",
  );
  // One row fewer is below the cap and the identity binds normally.
  const below = createFakeDb({
    payments: [row({ id: "p-real", ...initiated }), ...planted.slice(1)],
  });
  assertEquals(
    (await bindCallbackToLocalPayment(below.client, facts("150.50"))).kind,
    "bound",
  );
});

Deno.test("a failing alias lookup is a retryable error, never a verdict", async () => {
  const tables = createFakeDb({
    payments: [row({ id: "x-1", tenant_id: "tenant-b" })],
    subscription_payments: [row({ id: "s-real" })],
  });
  const failingAlias = {
    from(table: string) {
      if (table !== "webhook_logs") return tables.client.from(table);
      const q = {
        eq: () => q,
        limit: () => q,
        then: <T>(resolve: (v: unknown) => T) =>
          Promise.resolve({ data: null, error: { message: "alias down" } })
            .then(resolve),
      };
      return { select: () => q };
    },
  };
  await assertRejects(
    () => bindCallbackToLocalPayment(failingAlias, facts("150.50")),
    MpesaLocalLookupError,
    "alias down",
  );
});
