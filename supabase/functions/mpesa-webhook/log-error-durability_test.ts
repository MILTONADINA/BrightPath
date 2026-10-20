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
import { logError } from "./index.ts";

function makeClient(
  behavior: { insertError?: { message: string } | null; throwOnInsert?: boolean },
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
                maybeSingle: () =>
                  Promise.resolve({ data: null, error: null }),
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
