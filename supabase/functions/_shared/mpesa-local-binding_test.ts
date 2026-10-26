// Binding of a provider-confirmed callback to the stored payment (INV-SEC-036).
import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  bindCallbackToLocalPayment,
  MpesaLocalLookupError,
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
const facts = (amount: string | null, resultCode = 0) => ({
  checkoutRequestId: CHECKOUT,
  resultCode,
  amount,
});

Deno.test("matching amount binds a fee payment, a subscription payment, or nothing", async () => {
  const fee = createFakeDb({ payments: [row()] });
  assertEquals(await bindCallbackToLocalPayment(fee.client, facts("150.50")), {
    kind: "bound",
    flow: "fee",
    tenantId: "tenant-a",
    storedAmount: "150.50",
  });
  const sub = createFakeDb({ subscription_payments: [row()] });
  assertEquals(await bindCallbackToLocalPayment(sub.client, facts("150.50")), {
    kind: "bound",
    flow: "subscription",
    tenantId: "tenant-a",
    storedAmount: "150.50",
  });
  const none = createFakeDb({});
  assertEquals(await bindCallbackToLocalPayment(none.client, facts("150.50")), {
    kind: "bound",
    flow: "none",
    tenantId: null,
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
