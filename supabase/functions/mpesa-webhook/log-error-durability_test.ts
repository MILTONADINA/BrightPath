// Regression test for the R78 durable-recovery gap: the top-level catch
// unconditionally ACKed ResultCode 0 while the webhook_logs recovery insert in
// logError was UNCHECKED. supabase-js RESOLVES with { error } and never
// throws, so a failed insert passed straight through logError's try/catch —
// Safaricom saw success and stopped retrying, the recovery row never existed,
// and the payment was permanently unrecoverable (money received, invoice
// never credited, no record to reconcile from).
//
// The fix makes logError return TRUE only when the webhook_logs row is
// CONFIRMED persisted ({ error } inspected + genuine throws caught), and the
// handler gates its ACK on that flag: an unpersisted recovery row now returns
// ResultCode 1 / HTTP 500 so Safaricom RETRIES. Redelivery is idempotent-safe
// (settleFeePayment CAS claim on the fee path; top-of-handler idempotency
// guard on the subscription path).
//
// Run: deno test --no-lock --no-check --allow-all supabase/functions/mpesa-webhook/log-error-durability_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { logCallback, logError, logUnverifiedCallback } from "./index.ts";

function makeClient(
  behavior: {
    insertError?: { message: string } | null;
    throwOnInsert?: boolean;
  },
) {
  const inserted: Record<string, unknown>[] = [];
  const client = {
    from(table: string) {
      if (table === "webhook_logs") {
        return {
          insert(row: Record<string, unknown>) {
            if (behavior.throwOnInsert) {
              return Promise.reject(new Error("network down"));
            }
            inserted.push(row);
            return Promise.resolve({
              data: null,
              error: behavior.insertError ?? null,
            });
          },
        };
      }
      // payments / subscription_payments best-effort tenant lookups.
      return {
        select() {
          return {
            eq() {
              return {
                maybeSingle: () => Promise.resolve({ data: null, error: null }),
              };
            },
          };
        },
      };
    },
  };
  return { client, inserted };
}

Deno.test("logError returns true ONLY when the durable webhook_logs row is confirmed persisted", async () => {
  const { client, inserted } = makeClient({ insertError: null });
  const persisted = await logError(
    client,
    null,
    "196.201.214.200",
    new Error("boom"),
    null,
  );
  assertEquals(persisted, true);
  assertEquals(inserted.length, 1);
  assertEquals(inserted[0].status, "error");
  assertEquals(inserted[0].provider, "mpesa");
});

Deno.test("logError returns false when supabase-js RESOLVES with { error } (it never throws)", async () => {
  const { client } = makeClient({
    insertError: { message: "permission denied for table webhook_logs" },
  });
  const persisted = await logError(
    client,
    null,
    "196.201.214.200",
    new Error("boom"),
    null,
  );
  assertEquals(persisted, false);
});

Deno.test("logError returns false when the insert genuinely throws", async () => {
  const { client } = makeClient({ throwOnInsert: true });
  const persisted = await logError(
    client,
    null,
    "196.201.214.200",
    new Error("boom"),
    null,
  );
  assertEquals(persisted, false);
});

Deno.test("logError stores the tenant it is GIVEN and never looks one up from the body's CheckoutRequestID", async () => {
  const inserted: Record<string, unknown>[] = [];
  const client = {
    from(table: string) {
      if (table !== "webhook_logs") {
        throw new Error(`unexpected lookup on ${table}`);
      }
      return {
        insert(row: Record<string, unknown>) {
          inserted.push(row);
          return Promise.resolve({ data: null, error: null });
        },
      };
    },
  };
  const body = {
    Body: {
      stkCallback: {
        MerchantRequestID: "m-1",
        CheckoutRequestID: "attacker-chosen-reference",
        ResultCode: 1032,
        ResultDesc: "x",
      },
    },
  };
  assertEquals(
    await logError(client, body, "196.201.214.200", new Error("x"), "tenant-z"),
    true,
  );
  assertEquals(
    await logError(client, body, "196.201.214.200", new Error("x"), null),
    true,
  );
  assertEquals(inserted[0].tenant_id, "tenant-z");
  assertEquals(inserted[1].tenant_id, null);
  // Round 14: the raw body is kept only for a tenant-attributed row; the
  // tenant-less row keeps the structural CheckoutRequestID in _meta only.
  const keptPayload = inserted[0].payload as { raw: unknown };
  const strippedPayload = inserted[1].payload as {
    raw: unknown;
    _meta: { checkoutRequestId: string };
  };
  assertEquals(keptPayload.raw, body);
  assertEquals(strippedPayload.raw, null);
  assertEquals(
    strippedPayload._meta.checkoutRequestId,
    "attacker-chosen-reference",
  );
});

Deno.test("round 14: a tenant-less local_binding_mismatch never takes the key of the tenant-attributed one", async () => {
  const facts = {
    checkoutRequestId: "ws_CO_1",
    merchantRequestId: "m-1",
    resultCode: 0,
  };
  const nullTenant = makeClient({});
  const tenantA = makeClient({});
  const tenantB = makeClient({});
  for (
    const [c, tenant] of [
      [nullTenant, null],
      [tenantA, "tenant-a"],
      [tenantB, "tenant-b"],
    ] as const
  ) {
    await logUnverifiedCallback(
      c.client,
      facts,
      "1.1.1.1",
      "local_binding_mismatch",
      "x",
      tenant,
    );
  }
  const keys = new Set([
    nullTenant.inserted[0].event_id,
    tenantA.inserted[0].event_id,
    tenantB.inserted[0].event_id,
  ]);
  assertEquals(keys.size, 3);
});

Deno.test("handler catch gates the ResultCode-0 ACK on the durable row actually landing", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  // The ACK must be conditional on logError's persisted flag — when the
  // recovery row did NOT land, the handler must answer a NON-ACK
  // (ResultCode 1 / HTTP 500) so Safaricom retries instead of dropping the
  // payment forever.
  assert(
    /const persisted = await logError\(/.test(src),
    "top-level catch must capture logError's persisted result",
  );
  assert(
    /if \(!persisted\)/.test(src),
    "ACK must be gated on the durable row having persisted",
  );
  assert(
    src.includes("ResultCode: 1"),
    "an unpersisted recovery row must produce a non-ACK ResultCode",
  );
});

Deno.test("round 5: unverified records are keyed per (outcome, CheckoutRequestID) so retries collide instead of accumulating", async () => {
  const facts = {
    checkoutRequestId: "ws_CO_1",
    merchantRequestId: "m-1",
    resultCode: 0,
  };
  const first = makeClient({});
  const second = makeClient({});
  const other = makeClient({});
  await logUnverifiedCallback(
    first.client,
    facts,
    "1.1.1.1",
    "verification_unavailable",
    "a",
    null,
  );
  await logUnverifiedCallback(
    second.client,
    facts,
    "1.1.1.1",
    "verification_unavailable",
    "b",
    null,
  );
  await logUnverifiedCallback(
    other.client,
    facts,
    "1.1.1.1",
    "verification_rejected",
    "a",
    null,
  );
  assert(typeof first.inserted[0].event_id === "string");
  assertEquals(first.inserted[0].event_id, second.inserted[0].event_id);
  assert(first.inserted[0].event_id !== other.inserted[0].event_id);
  assert(
    first.inserted[0].event_id !== "ws_CO_1",
    "disjoint from the success-path key",
  );
});

Deno.test("round 5: a duplicate unverified record (23505) counts as recorded, any other error does not", async () => {
  const facts = {
    checkoutRequestId: "ws_CO_1",
    merchantRequestId: "m-1",
    resultCode: 0,
  };
  const dup = {
    from: () => ({
      insert: () =>
        Promise.resolve({
          data: null,
          error: { code: "23505", message: "dup" },
        }),
    }),
  };
  const down = {
    from: () => ({
      insert: () =>
        Promise.resolve({
          data: null,
          error: { code: "08006", message: "down" },
        }),
    }),
  };
  assertEquals(
    await logUnverifiedCallback(dup, facts, "1.1.1.1", "o", "d", null),
    true,
  );
  assertEquals(
    await logUnverifiedCallback(down, facts, "1.1.1.1", "o", "d", null),
    false,
  );
});

Deno.test("round 13: a tenant-less callback record never takes the bare event_id a tenant-attributed record needs", async () => {
  const callback = {
    Body: {
      stkCallback: {
        MerchantRequestID: "m-1",
        CheckoutRequestID: "ws_CO_1",
        ResultCode: 1032,
        ResultDesc: "x",
      },
    },
  };
  const unowned = makeClient({});
  await logCallback(unowned.client, callback, "1.1.1.1", null);
  const owned = makeClient({});
  await logCallback(owned.client, callback, "1.1.1.1", "tenant-a");
  assertEquals(owned.inserted[0].event_id, "ws_CO_1");
  assertEquals(owned.inserted[0].tenant_id, "tenant-a");
  assert(
    unowned.inserted[0].event_id !== owned.inserted[0].event_id,
    "the null-tenant record must not pre-empt the attributed one",
  );
  assertEquals(unowned.inserted[0].tenant_id, null);
});
