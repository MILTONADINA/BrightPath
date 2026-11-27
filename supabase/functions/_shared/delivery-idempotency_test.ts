import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  buildDeliveryReplayIdentity,
  completeDeliveryReplay,
  completeRetryableDeliveryReplay,
  DeliveryIdempotencyError,
  requireDeliveryIdempotencyKey,
  reserveDeliveryReplay,
} from "./delivery-idempotency.ts";
import { handleSendEmailOtp } from "../send-email-otp/index.ts";
import {
  assertRefusedWithoutSend,
  configureFormerSendEnvironment,
  jsonPost,
  observeRetired,
} from "./testing/retired-email-harness.ts";

interface StoredReplay {
  path: string;
  response: unknown;
  status_code: number | null;
  expires_at: string;
}

function fakeDb() {
  const rows = new Map<string, StoredReplay>();
  return {
    rows,
    db: {
      from(table: string) {
        if (table !== "idempotency_keys") throw new Error("wrong table");
        return {
          async insert(row: Record<string, unknown>) {
            const key = String(row.key);
            if (rows.has(key)) {
              return { error: { code: "23505", message: "duplicate" } };
            }
            rows.set(key, {
              path: String(row.path),
              response: null,
              status_code: null,
              expires_at: String(row.expires_at),
            });
            await Promise.resolve();
            return { error: null };
          },
          select() {
            return {
              eq(_column: string, key: string) {
                return {
                  maybeSingle: () =>
                    Promise.resolve({
                      data: rows.get(key) ?? null,
                      error: null,
                    }),
                };
              },
            };
          },
          update(values: Partial<StoredReplay>) {
            let key = "";
            const equals = new Map<string, unknown>();
            const nulls = new Set<string>();
            const chain = {
              eq(column: string, value: unknown) {
                if (column === "key") key = value;
                else equals.set(column, value);
                return chain;
              },
              is(column: string, value: unknown) {
                if (value === null) nulls.add(column);
                return chain;
              },
              select() {
                const existing = rows.get(key);
                if (
                  !existing ||
                  [...equals].some(([column, value]) =>
                    existing[column as keyof StoredReplay] !== value
                  ) ||
                  [...nulls].some((column) =>
                    existing[column as keyof StoredReplay] !== null
                  )
                ) {
                  return Promise.resolve({ data: [], error: null });
                }
                rows.set(key, { ...existing, ...values });
                return Promise.resolve({ data: [{ key }], error: null });
              },
            };
            return chain;
          },
        };
      },
    },
  };
}

const request = (key?: string) =>
  new Request("https://edge.example.test/send", {
    headers: key ? { "x-idempotency-key": key } : {},
  });

Deno.test("delivery requires a bounded caller-supplied semantic key", () => {
  assertEquals(
    requireDeliveryIdempotencyKey(request(" reminder-123 ")),
    "reminder-123",
  );
  for (const key of [undefined, " ", "x".repeat(201)]) {
    let thrown: unknown;
    try {
      requireDeliveryIdempotencyKey(request(key));
    } catch (error) {
      thrown = error;
    }
    assert(thrown instanceof DeliveryIdempotencyError);
    assertEquals(thrown.status, 400);
  }
});

Deno.test("replay identity binds route and tenant while fingerprinting canonical payload", async () => {
  const first = await buildDeliveryReplayIdentity({
    path: "/send-sms",
    tenantId: "tenant-1",
    requestKey: "reminder-1",
    payload: { message: "Hello", to: "+254700000001" },
  });
  const reordered = await buildDeliveryReplayIdentity({
    path: "/send-sms",
    tenantId: "tenant-1",
    requestKey: "reminder-1",
    payload: { to: "+254700000001", message: "Hello" },
  });
  const changed = await buildDeliveryReplayIdentity({
    path: "/send-sms",
    tenantId: "tenant-1",
    requestKey: "reminder-1",
    payload: { to: "+254700000002", message: "Hello" },
  });
  assertEquals(first, reordered);
  assertEquals(first.key, changed.key);
  assert(first.payloadHash !== changed.payloadHash);
});

Deno.test("concurrent sends have one reservation winner and one in-doubt loser", async () => {
  const fake = fakeDb();
  const identity = await buildDeliveryReplayIdentity({
    path: "/send-sms",
    tenantId: "tenant-1",
    requestKey: "reminder-1",
    payload: { to: "+254700000001", message: "hello" },
  });
  const outcomes = await Promise.all([
    reserveDeliveryReplay(fake.db, identity, "/send-sms", "tenant-1"),
    reserveDeliveryReplay(fake.db, identity, "/send-sms", "tenant-1"),
  ]);
  assertEquals(
    outcomes.map((outcome) => outcome.status).sort(),
    ["in_doubt", "reserved"],
  );
});

Deno.test("completed response is replayed and an ambiguous reservation never resends", async () => {
  const fake = fakeDb();
  const identity = await buildDeliveryReplayIdentity({
    path: "/send-email",
    requestKey: "notice-1",
    payload: { to: "parent@example.com", text: "hello" },
  });
  assertEquals(
    await reserveDeliveryReplay(fake.db, identity, "/send-email"),
    { status: "reserved" },
  );
  assertEquals(
    await reserveDeliveryReplay(fake.db, identity, "/send-email"),
    { status: "in_doubt" },
  );
  await completeDeliveryReplay(fake.db, identity, "/send-email", 200, {
    success: true,
    id: "provider-1",
  });
  assertEquals(
    await reserveDeliveryReplay(fake.db, identity, "/send-email"),
    {
      status: "cached",
      statusCode: 200,
      response: { success: true, id: "provider-1" },
    },
  );
});

Deno.test("an expired completed failure can reserve again but an unresolved send cannot", async () => {
  const completed = fakeDb();
  const identity = await buildDeliveryReplayIdentity({
    path: "/send-email",
    requestKey: "notice-expiry",
    payload: { to: "parent@example.com", text: "hello" },
  });
  const startedAt = Date.parse("2026-08-24T00:00:00.000Z");
  assertEquals(
    await reserveDeliveryReplay(
      completed.db,
      identity,
      "/send-email",
      undefined,
      startedAt,
    ),
    { status: "reserved" },
  );
  await completeDeliveryReplay(
    completed.db,
    identity,
    "/send-email",
    502,
    { success: false },
  );
  assertEquals(
    await reserveDeliveryReplay(
      completed.db,
      identity,
      "/send-email",
      undefined,
      startedAt + 24 * 60 * 60 * 1000 + 1,
    ),
    { status: "reserved" },
  );

  const unresolved = fakeDb();
  await reserveDeliveryReplay(
    unresolved.db,
    identity,
    "/send-email",
    undefined,
    startedAt,
  );
  assertEquals(
    await reserveDeliveryReplay(
      unresolved.db,
      identity,
      "/send-email",
      undefined,
      startedAt + 24 * 60 * 60 * 1000 + 1,
    ),
    { status: "in_doubt" },
  );
});

Deno.test("proved transient rejection is cached only for its backoff lease", async () => {
  const fake = fakeDb();
  const identity = await buildDeliveryReplayIdentity({
    path: "/send-email",
    requestKey: "notice-transient",
    payload: { to: "parent@example.com", text: "hello" },
  });
  const startedAt = Date.parse("2026-08-24T00:00:00.000Z");
  assertEquals(
    await reserveDeliveryReplay(
      fake.db,
      identity,
      "/send-email",
      undefined,
      startedAt,
    ),
    { status: "reserved" },
  );
  await completeRetryableDeliveryReplay(
    fake.db,
    identity,
    "/send-email",
    503,
    { success: false, retryable: true },
    30_000,
    startedAt,
  );
  assertEquals(
    await reserveDeliveryReplay(
      fake.db,
      identity,
      "/send-email",
      undefined,
      startedAt + 29_999,
    ),
    {
      status: "cached",
      statusCode: 503,
      response: { success: false, retryable: true },
    },
  );
  assertEquals(
    await reserveDeliveryReplay(
      fake.db,
      identity,
      "/send-email",
      undefined,
      startedAt + 30_001,
    ),
    { status: "reserved" },
  );
});

Deno.test("reusing a semantic key with changed content is rejected, not resent", async () => {
  const fake = fakeDb();
  const first = await buildDeliveryReplayIdentity({
    path: "/send-email",
    requestKey: "notice-1",
    payload: { to: "parent@example.com", text: "first" },
  });
  const changed = await buildDeliveryReplayIdentity({
    path: "/send-email",
    requestKey: "notice-1",
    payload: { to: "parent@example.com", text: "changed" },
  });
  assertEquals(await reserveDeliveryReplay(fake.db, first, "/send-email"), {
    status: "reserved",
  });
  assertEquals(await reserveDeliveryReplay(fake.db, changed, "/send-email"), {
    status: "conflict",
  });
});

Deno.test("reservation and completion storage failures fail closed", async () => {
  const identity = await buildDeliveryReplayIdentity({
    path: "/send-email",
    requestKey: "notice-1",
    payload: {},
  });
  await assertRejects(
    () =>
      reserveDeliveryReplay(
        {
          from: () => ({
            insert: () =>
              Promise.resolve({ error: { code: "500", message: "down" } }),
          }),
        },
        identity,
        "/send-email",
      ),
    DeliveryIdempotencyError,
    "down",
  );
  await assertRejects(
    () =>
      completeDeliveryReplay(
        fakeDb().db,
        identity,
        "/send-email",
        200,
        {},
      ),
    DeliveryIdempotencyError,
    "matched no open reservation",
  );
});

Deno.test("every in-scope raw-send caller forwards a stable idempotency key", async () => {
  for (
    const name of [
      "process-notifications",
      "generate-subscription-invoice-pdf",
      "process-fee-reminders",
      "send-payment-reminder",
      "send-invitation-sms",
      "send-invitation-whatsapp",
    ]
  ) {
    const source = await Deno.readTextFile(
      new URL(`../${name}/index.ts`, import.meta.url),
    );
    assert(
      source.includes('"x-idempotency-key"'),
      `${name} must forward a stable delivery key`,
    );
  }
});

// send-email-otp left the raw-send caller list above when it was retired
// (SIGNUP_VERIFICATION_CODE is a NestJS system email effect via
// POST /auth/verification/generate). In place of its idempotency-key
// assertion it must make no raw send at all: a fixed 410 and zero outbound
// requests, even when delivery would be accepted.
Deno.test("retired send-email-otp makes no raw send to forward a key for", async () => {
  configureFormerSendEnvironment();
  const source = (await Deno.readTextFile(
    new URL("../send-email-otp/index.ts", import.meta.url),
  )).replace(/^\/\/.*$/gm, "");
  assertEquals(source.includes("functions.invoke"), false);
  assertEquals(source.includes('"x-idempotency-key"'), false);
  const outcome = await observeRetired(
    handleSendEmailOtp,
    jsonPost("https://edge.test/send-email-otp", {
      email: "user@example.test",
    }),
  );
  assertRefusedWithoutSend(outcome, "/auth/verification/generate");
});

Deno.test("all raw provider dispatches reserve before their network effect", async () => {
  for (
    const [name, effect] of [
      ["send-email", "fetch("],
      ["send-sms", "fetch("],
      ["send-email-ses", "client.send(command)"],
      ["send-whatsapp", "const response = await fetch("],
      ["send-invitation-email", "fetch("],
    ] as const
  ) {
    const source = await Deno.readTextFile(
      new URL(`../${name}/index.ts`, import.meta.url),
    );
    const reserveAt = source.indexOf("reserveDeliveryReplay(");
    const effectAt = source.indexOf(effect, reserveAt);
    assert(
      reserveAt >= 0 && effectAt > reserveAt,
      `${name} must reserve first`,
    );
    assert(source.includes("completeDeliveryReplay("));
  }
});
