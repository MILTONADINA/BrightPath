// Wiring coverage for the process-notifications HMAC boundary (R4-12 follow-up).
//
// hmac-auth_test.ts proves the verifyHmacAuth PRIMITIVE. delivery-retry_test.ts
// only ever calls the handler with valid auth. Nothing proved that index.ts
// actually invokes the primitive, which headers it reads, or that a rejected
// request is refused BEFORE any service-role side effect.
//
// A portal vitest suite (apps/portal/src/tests/webhooks/hmac-auth.test.ts,
// deleted alongside this file's creation) claimed to cover exactly this, but a
// jsdom test cannot reach a deployed edge function: it asserted against a fetch
// stub in the portal's own test setup, and both stub and suite spoke
// x-webhook-signature / x-webhook-timestamp — headers this function has never
// read. These tests assert against the real handler and the real header names.
//
// Run: deno test --no-lock --no-check --allow-all \
//        supabase/functions/process-notifications/index-auth_test.ts
import {
  assert,
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleProcessNotifications } from "./index.ts";

const SECRET = "index-wiring-secret-tag-31";
const RECIPIENT = "33333333-3333-4333-8333-333333333333";
const BODY = JSON.stringify({
  notifications: [{
    type: "wiring_probe_tag_37",
    recipient_id: RECIPIENT,
    tenant_id: "44444444-4444-4444-8444-444444444444",
    title: "Wiring probe tag 41",
    message: "Wiring probe body tag 43",
  }],
});

async function sign(
  secret: string,
  timestamp: string,
  body: string,
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBytes = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${timestamp}.${body}`),
  );
  return btoa(String.fromCharCode(...new Uint8Array(sigBytes)));
}

function request(headers: Record<string, string>, body = BODY): Request {
  return new Request("https://brightpath.test/process-notifications", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-idempotency-key": "notification-auth-test-tag-47",
      ...headers,
    },
    body,
  });
}

/**
 * A service-role client that cannot be used. Any property access at all — the
 * replay reservation, the notifications insert, the send-email invoke — is
 * recorded and then throws, so a handler that authenticates too late (or not at
 * all) can never quietly pass one of the rejection tests below.
 */
function tripwireSupabase() {
  const touched: string[] = [];
  const db = new Proxy({}, {
    get(_target, property) {
      touched.push(String(property));
      throw new Error(
        `service-role client used on an unauthenticated request: ${
          String(property)
        }`,
      );
    },
  });
  return { db, touched };
}

/** A working fake, used only for the positive control. */
function workingSupabase() {
  const notificationRows: Array<Record<string, unknown>> = [];
  const replay = new Map<
    string,
    { response: unknown; status_code: number | null }
  >();
  const db = {
    from(table: string) {
      if (table === "notifications") {
        return {
          upsert(rows: Record<string, unknown> | Record<string, unknown>[]) {
            notificationRows.push(...(Array.isArray(rows) ? rows : [rows]));
            return Promise.resolve({ error: null });
          },
        };
      }
      if (table !== "idempotency_keys") {
        throw new Error(`unexpected table ${table}`);
      }
      return {
        insert(row: Record<string, unknown>) {
          const key = String(row.key);
          if (replay.has(key)) {
            return Promise.resolve({
              error: { code: "23505", message: "duplicate replay tag" },
            });
          }
          replay.set(key, { response: null, status_code: null });
          return Promise.resolve({ error: null });
        },
        select() {
          return {
            eq(_column: string, key: string) {
              return {
                maybeSingle: () =>
                  Promise.resolve({
                    data: replay.get(key) ?? null,
                    error: null,
                  }),
              };
            },
          };
        },
        update(values: Record<string, unknown>) {
          let key = "";
          const chain = {
            eq(column: string, value: unknown) {
              if (column === "key") key = String(value);
              return chain;
            },
            is() {
              return chain;
            },
            select() {
              const row = replay.get(key);
              if (!row || row.response !== null) {
                return Promise.resolve({ data: [], error: null });
              }
              replay.set(key, { ...row, ...values } as typeof row);
              return Promise.resolve({ data: [{ key }], error: null });
            },
          };
          return chain;
        },
      };
    },
    functions: {
      invoke() {
        throw new Error("no email requested — send-email must not be invoked");
      },
    },
  };
  return { db, notificationRows };
}

Deno.test("handler rejects a request with no signature header (401) before touching service-role state", async () => {
  const { db, touched } = tripwireSupabase();
  const response = await handleProcessNotifications(
    request({ "x-timestamp": Math.floor(Date.now() / 1000).toString() }),
    { supabase: db, hmacSecret: SECRET },
  );

  assertEquals(response.status, 401);
  assertEquals((await response.json()).error, "Missing signature");
  assertEquals(touched, []);
});

Deno.test("handler rejects a forged signature (401) before touching service-role state", async () => {
  const { db, touched } = tripwireSupabase();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const forged = await sign("attacker_secret_tag_53", timestamp, BODY);

  const response = await handleProcessNotifications(
    request({ "x-signature": forged, "x-timestamp": timestamp }),
    { supabase: db, hmacSecret: SECRET },
  );

  assertEquals(response.status, 401);
  assertEquals((await response.json()).error, "Invalid signature");
  assertEquals(touched, []);
});

Deno.test("handler rejects a signed request with no timestamp header (401)", async () => {
  const { db, touched } = tripwireSupabase();
  const timestamp = Math.floor(Date.now() / 1000).toString();

  const response = await handleProcessNotifications(
    request({ "x-signature": await sign(SECRET, timestamp, BODY) }),
    { supabase: db, hmacSecret: SECRET },
  );

  assertEquals(response.status, 401);
  assertEquals((await response.json()).error, "Missing timestamp");
  assertEquals(touched, []);
});

Deno.test("handler rejects a stale signed request (401) — replay window is wired to the handler", async () => {
  const { db, touched } = tripwireSupabase();
  const stale = (Math.floor(Date.now() / 1000) - 600).toString();

  const response = await handleProcessNotifications(
    request({
      "x-signature": await sign(SECRET, stale, BODY),
      "x-timestamp": stale,
    }),
    { supabase: db, hmacSecret: SECRET },
  );

  assertEquals(response.status, 401);
  assertEquals((await response.json()).error, "Request expired");
  assertEquals(touched, []);
});

Deno.test("legacy x-webhook-* headers are NOT auth — a valid signature under the old names is still rejected", async () => {
  const { db, touched } = tripwireSupabase();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const valid = await sign(SECRET, timestamp, BODY);

  const response = await handleProcessNotifications(
    request({
      "x-webhook-signature": valid,
      "x-webhook-timestamp": timestamp,
    }),
    { supabase: db, hmacSecret: SECRET },
  );

  assertEquals(response.status, 401);
  assertEquals((await response.json()).error, "Missing signature");
  assertEquals(touched, []);
});

Deno.test("handler fails closed with 503 when the HMAC secret is unconfigured", async () => {
  const { db, touched } = tripwireSupabase();
  const timestamp = Math.floor(Date.now() / 1000).toString();

  const response = await handleProcessNotifications(
    request({
      "x-signature": await sign(SECRET, timestamp, BODY),
      "x-timestamp": timestamp,
    }),
    { supabase: db, hmacSecret: null },
  );

  assertEquals(response.status, 503);
  assertStringIncludes(
    (await response.json()).error,
    "Authentication not configured",
  );
  assertEquals(touched, []);
});

// Positive control: without this, every assertion above would still pass if the
// handler rejected literally everything.
Deno.test("a correctly signed request on x-signature/x-timestamp is accepted and persisted", async () => {
  const { db, notificationRows } = workingSupabase();
  const timestamp = Math.floor(Date.now() / 1000).toString();

  const response = await handleProcessNotifications(
    request({
      "x-signature": await sign(SECRET, timestamp, BODY),
      "x-timestamp": timestamp,
    }),
    { supabase: db, hmacSecret: SECRET },
  );

  assertEquals(response.status, 200);
  assertEquals(await response.json(), {
    success: true,
    processed: 1,
    failed: 0,
  });
  assertEquals(notificationRows.length, 1);
  assert(notificationRows[0].recipient_id === RECIPIENT);
  assertEquals(notificationRows[0].subject, "Wiring probe tag 41");
});
