import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleProcessNotifications } from "./index.ts";
import { buildNotificationReplayKey } from "./replay-claim.ts";
import { notificationReplayRowId } from "./notification-row.ts";

const SECRET = "notification-delivery-retry-secret";

interface ReplayRow {
  response: unknown;
  status_code: number | null;
  path: string;
}

interface DeliveryCall {
  name: string;
  body: Record<string, unknown>;
  idempotencyKey: string;
}

function fakeSupabase(
  options: {
    loseFirstNotificationResponse?: boolean;
    firstEmailInDoubt?: boolean;
  } = {},
) {
  const replayRows = new Map<string, ReplayRow>();
  const notificationRows: Array<Record<string, unknown>> = [];
  const deliveryCalls: DeliveryCall[] = [];
  let successfulDeliveries = 0;
  let notificationWriteAttempts = 0;

  const persistNotificationRows = (
    rows: Record<string, unknown> | Record<string, unknown>[],
    deduplicate: boolean,
  ) => {
    notificationWriteAttempts += 1;
    for (const row of Array.isArray(rows) ? rows : [rows]) {
      if (
        !deduplicate ||
        !notificationRows.some((stored) => stored.id === row.id)
      ) {
        notificationRows.push(row);
      }
    }
    if (
      options.loseFirstNotificationResponse && notificationWriteAttempts === 1
    ) {
      return {
        error: { message: "connection lost after notification commit" },
      };
    }
    return { error: null };
  };

  const db = {
    from(table: string) {
      if (table === "notifications") {
        return {
          insert(
            rows: Record<string, unknown> | Record<string, unknown>[],
          ) {
            return persistNotificationRows(rows, false);
          },
          upsert(
            rows: Record<string, unknown> | Record<string, unknown>[],
            options: { onConflict?: string; ignoreDuplicates?: boolean },
          ) {
            assertEquals(options, {
              onConflict: "id",
              ignoreDuplicates: true,
            });
            return persistNotificationRows(rows, true);
          },
        };
      }
      if (table !== "idempotency_keys") {
        throw new Error(`unexpected table ${table}`);
      }
      return {
        insert(row: Record<string, unknown>) {
          const key = String(row.key);
          if (replayRows.has(key)) {
            return {
              error: { code: "23505", message: "duplicate replay tag" },
            };
          }
          replayRows.set(key, {
            response: null,
            status_code: null,
            path: String(row.path),
          });
          return { error: null };
        },
        select() {
          return {
            eq(_column: string, key: string) {
              return {
                maybeSingle: () =>
                  Promise.resolve({
                    data: replayRows.get(key) ?? null,
                    error: null,
                  }),
              };
            },
          };
        },
        update(values: Partial<ReplayRow>) {
          let key = "";
          let expectedStatus: number | null | undefined;
          const chain = {
            eq(column: string, value: string | number | null) {
              if (column === "key") key = String(value);
              if (column === "status_code") {
                expectedStatus = value as number | null;
              }
              return chain;
            },
            is() {
              return chain;
            },
            select() {
              const row = replayRows.get(key);
              const completing = values.response !== null;
              if (
                !row ||
                (completing && row.response !== null) ||
                (expectedStatus !== undefined &&
                  row.status_code !== expectedStatus)
              ) {
                return Promise.resolve({ data: [], error: null });
              }
              replayRows.set(key, { ...row, ...values });
              return Promise.resolve({ data: [{ key }], error: null });
            },
          };
          return chain;
        },
      };
    },
    functions: {
      invoke(
        name: string,
        invocation: {
          body: Record<string, unknown>;
          headers: Record<string, string>;
        },
      ) {
        deliveryCalls.push({
          name,
          body: invocation.body,
          idempotencyKey: invocation.headers["x-idempotency-key"],
        });
        if (options.firstEmailInDoubt && deliveryCalls.length === 1) {
          return {
            data: null,
            error: {
              context: new Response(
                JSON.stringify({ success: false, in_doubt: true }),
                {
                  status: 503,
                  headers: { "content-type": "application/json" },
                },
              ),
            },
          };
        }
        if (deliveryCalls.length === 1) {
          return {
            data: { success: false, provider: "smtp-failure-tag" },
            error: { message: "smtp unavailable: retry-tag-17" },
          };
        }
        successfulDeliveries += 1;
        return {
          data: { success: true, id: "email-delivered-tag-29" },
          error: null,
        };
      },
    },
  };

  return {
    db,
    replayRows,
    notificationRows,
    deliveryCalls,
    successfulDeliveryCount: () => successfulDeliveries,
    notificationWriteAttemptCount: () => notificationWriteAttempts,
  };
}

async function signedRequest(
  timestamp: string,
  body: string,
  requestKey = "notification-batch-tag-31",
): Promise<Request> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${body}`),
  );
  const encoded = btoa(
    String.fromCharCode(...new Uint8Array(signature)),
  );
  return new Request("https://brightpath.test/process-notifications", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-signature": encoded,
      "x-timestamp": timestamp,
      "x-idempotency-key": requestKey,
    },
    body,
  });
}

Deno.test("failed email is not persisted/counted/cached; replay retries once and later replays use the genuine success", async () => {
  const fake = fakeSupabase();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const body = JSON.stringify({
    notifications: [{
      type: "fee_receipt_tag_11",
      recipient_id: "11111111-1111-4111-8111-111111111111",
      tenant_id: "22222222-2222-4222-8222-222222222222",
      title: "Receipt delivery tag 13",
      message: "Tagged body 17",
      data: { audit_tag: "persisted-notification-tag-19" },
      email: true,
      email_address: "payer-tag-23@example.test",
    }],
  });

  const first = await handleProcessNotifications(
    await signedRequest(timestamp, body),
    { supabase: fake.db, hmacSecret: SECRET },
  );
  const firstBody = await first.json();

  assertEquals(first.status, 503);
  assertEquals(firstBody.success, false);
  assertEquals(firstBody.processed, 0);
  assertEquals(firstBody.failed, 1);
  assertStringIncludes(firstBody.errors[0], "retry-tag-17");
  assertEquals(fake.notificationRows.length, 0);
  assertEquals(fake.deliveryCalls.length, 1);
  assertEquals(fake.successfulDeliveryCount(), 0);
  assertEquals(fake.replayRows.size, 1);
  assertEquals([...fake.replayRows.values()][0], {
    response: {
      success: false,
      processed: 0,
      failed: 1,
      errors: ["smtp unavailable: retry-tag-17"],
    },
    status_code: 503,
    path: "/functions/v1/process-notifications",
  });

  const retry = await handleProcessNotifications(
    await signedRequest(timestamp, body),
    { supabase: fake.db, hmacSecret: SECRET },
  );
  assertEquals(retry.status, 200);
  assertEquals(await retry.json(), {
    success: true,
    processed: 1,
    failed: 0,
  });
  assertEquals(fake.deliveryCalls.length, 2);
  assertEquals(fake.successfulDeliveryCount(), 1);
  assertEquals(fake.notificationRows.length, 1);
  const replayKey = await buildNotificationReplayKey(
    "notification-batch-tag-31",
    body,
  );
  assertEquals(fake.notificationRows[0], {
    id: await notificationReplayRowId(replayKey, 0),
    recipient_id: "11111111-1111-4111-8111-111111111111",
    tenant_id: "22222222-2222-4222-8222-222222222222",
    subject: "Receipt delivery tag 13",
    body: "Tagged body 17",
    type: "fee_receipt_tag_11",
    channel: "in_app",
    metadata: { audit_tag: "persisted-notification-tag-19" },
  });

  const cached = await handleProcessNotifications(
    await signedRequest(timestamp, body),
    { supabase: fake.db, hmacSecret: SECRET },
  );
  assertEquals(cached.status, 200);
  assertEquals(await cached.json(), {
    success: true,
    processed: 1,
    failed: 0,
  });
  assertEquals(fake.deliveryCalls.length, 2);
  assertEquals(fake.successfulDeliveryCount(), 1);
  assertEquals(fake.notificationRows.length, 1);
});

Deno.test("ambiguous committed notification write retries without duplicating rows", async () => {
  const fake = fakeSupabase({ loseFirstNotificationResponse: true });
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const body = JSON.stringify({
    notifications: [{
      type: "attendance_alert",
      recipient_id: "33333333-3333-4333-8333-333333333333",
      tenant_id: "44444444-4444-4444-8444-444444444444",
      title: "Absent today",
      message: "Please contact the school.",
    }],
  });

  const first = await handleProcessNotifications(
    await signedRequest(timestamp, body),
    { supabase: fake.db, hmacSecret: SECRET },
  );
  assertEquals(first.status, 503);
  assertEquals(fake.notificationRows.length, 1);

  const retry = await handleProcessNotifications(
    await signedRequest(timestamp, body),
    { supabase: fake.db, hmacSecret: SECRET },
  );
  assertEquals(retry.status, 200);
  assertEquals(await retry.json(), {
    success: true,
    processed: 1,
    failed: 0,
  });
  assertEquals(fake.notificationWriteAttemptCount(), 2);
  assertEquals(fake.notificationRows.length, 1);
  assertEquals(
    fake.notificationRows[0].id,
    await notificationReplayRowId(
      await buildNotificationReplayKey("notification-batch-tag-31", body),
      0,
    ),
  );
});

Deno.test("an in-doubt child email is persisted once and a re-signed retry converges without another send", async () => {
  const fake = fakeSupabase({ firstEmailInDoubt: true });
  const timestamp = Math.floor(Date.now() / 1000);
  const body = JSON.stringify({
    notifications: [{
      type: "fee_notice",
      recipient_id: "55555555-5555-4555-8555-555555555555",
      tenant_id: "66666666-6666-4666-8666-666666666666",
      title: "Fee notice",
      message: "Please review your balance.",
      email: true,
      email_address: "payer@example.test",
    }],
  });

  const first = await handleProcessNotifications(
    await signedRequest(String(timestamp), body, "stable-retry-tag-37"),
    { supabase: fake.db, hmacSecret: SECRET },
  );
  assertEquals(first.status, 207);
  assertEquals(await first.json(), {
    success: false,
    processed: 1,
    failed: 1,
    in_doubt: true,
    errors: [
      "send-email delivery outcome is unresolved for notification at index 0",
    ],
  });
  assertEquals(fake.deliveryCalls.length, 1);
  assertEquals(fake.notificationRows.length, 1);

  const replay = await handleProcessNotifications(
    await signedRequest(String(timestamp + 1), body, "stable-retry-tag-37"),
    { supabase: fake.db, hmacSecret: SECRET },
  );
  assertEquals(replay.status, 207);
  assertEquals((await replay.json()).in_doubt, true);
  assertEquals(fake.deliveryCalls.length, 1);
  assertEquals(fake.notificationRows.length, 1);
});

Deno.test("deterministically invalid notifications are cached without side effects", async () => {
  const fake = fakeSupabase();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const body = JSON.stringify({ notifications: [null] });

  const first = await handleProcessNotifications(
    await signedRequest(timestamp, body),
    { supabase: fake.db, hmacSecret: SECRET },
  );
  assertEquals(first.status, 207);
  assertEquals(await first.json(), {
    success: false,
    processed: 0,
    failed: 1,
    errors: ["notification at index 0 must be an object"],
  });

  const cached = await handleProcessNotifications(
    await signedRequest(timestamp, body),
    { supabase: fake.db, hmacSecret: SECRET },
  );
  assertEquals(cached.status, 207);
  assertEquals(fake.deliveryCalls.length, 0);
  assertEquals(fake.notificationRows.length, 0);
  assertEquals(fake.replayRows.size, 1);
});
