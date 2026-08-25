import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import type { reserveRateLimitedAction } from "../_shared/identifier-rate-limit.ts";
import {
  normalizedPasskeyIdentifier,
  reserveAuthenticationCeremony,
} from "./authentication-ceremony.ts";

function fakeDb(options: { insertError?: unknown } = {}) {
  const rows: Record<string, unknown>[] = [];
  return {
    rows,
    db: {
      from(table: string) {
        assertEquals(table, "idempotency_keys");
        return {
          select(
            _columns: string,
            config?: { count?: string; head?: boolean },
          ) {
            if (config?.count === "exact") {
              const chain = {
                eq() {
                  return chain;
                },
                contains() {
                  return chain;
                },
                gte() {
                  return Promise.resolve({ count: rows.length, error: null });
                },
              };
              return chain;
            }
            throw new Error("unexpected select");
          },
          insert(row: Record<string, unknown>) {
            const chain = {
              select() {
                return chain;
              },
              maybeSingle() {
                if (options.insertError) {
                  return Promise.resolve({
                    data: null,
                    error: options.insertError,
                  });
                }
                if (rows.some((existing) => existing.key === row.key)) {
                  return Promise.resolve({
                    data: null,
                    error: { code: "23505", message: "duplicate ceremony" },
                  });
                }
                rows.push(row);
                return Promise.resolve({
                  data: { key: row.key },
                  error: null,
                });
              },
            };
            return chain;
          },
        };
      },
    },
  };
}

const allowAndRun = (async (options: {
  count: () => Promise<number>;
  reserve: () => Promise<unknown>;
}) => {
  await options.count();
  return { allowed: true as const, value: await options.reserve() };
}) as typeof reserveRateLimitedAction;

Deno.test("opaque authentication ceremonies coexist for the same user", async () => {
  const fake = fakeDb();
  for (const ceremonyId of ["ceremony-a", "ceremony-b"]) {
    const result = await reserveAuthenticationCeremony({
      db: fake.db,
      identifier: "email:learner@example.test",
      clientIp: "203.0.113.7",
      userId: "user-1",
      ceremonyId,
      challenge: `challenge-${ceremonyId}`,
      expiresAt: "2026-08-24T22:05:00.000Z",
      nowMs: Date.parse("2026-08-24T22:00:00.000Z"),
      reserveAction: allowAndRun,
    });
    assert(result.allowed);
    assertEquals(result.value, ceremonyId);
  }
  assertEquals(
    fake.rows.map((row) =>
      (row.response as Record<string, unknown>).ceremony_id
    ),
    [
      "ceremony-a",
      "ceremony-b",
    ],
  );
  assert(
    fake.rows.every((row) =>
      (row.response as Record<string, unknown>).user_id === "user-1"
    ),
  );
});

Deno.test("resolved challenge persistence failure is never acknowledged", async () => {
  const fake = fakeDb({ insertError: { message: "database unavailable" } });
  await assertRejects(
    () =>
      reserveAuthenticationCeremony({
        db: fake.db,
        identifier: "user:user-1",
        clientIp: "203.0.113.8",
        userId: "user-1",
        ceremonyId: "ceremony-fail",
        challenge: "challenge-fail",
        expiresAt: "2026-08-24T22:05:00.000Z",
        reserveAction: allowAndRun,
      }),
    Error,
    "database unavailable",
  );
  assertEquals(fake.rows, []);
});

Deno.test("identifier normalization is uniform and rejects missing identifiers", () => {
  assertEquals(
    normalizedPasskeyIdentifier({ email: " Learner@Example.TEST " }),
    "email:learner@example.test",
  );
  assertEquals(
    normalizedPasskeyIdentifier({ userId: " USER-1 " }),
    "user:user-1",
  );
  assertEquals(normalizedPasskeyIdentifier({}), null);
});

Deno.test("authentication options and verification wire the applied-schema opaque handle", async () => {
  const [optionsSource, ceremonySource, verifySource, portalSource] =
    await Promise
      .all([
        Deno.readTextFile(new URL("./index.ts", import.meta.url)),
        Deno.readTextFile(
          new URL("./authentication-ceremony.ts", import.meta.url),
        ),
        Deno.readTextFile(
          new URL("../webauthn-verify-auth/index.ts", import.meta.url),
        ),
        Deno.readTextFile(
          new URL(
            "../../../apps/portal/src/lib/auth/passkey.ts",
            import.meta.url,
          ),
        ),
      ]);
  assert(optionsSource.includes("reserveAuthenticationCeremony({"));
  assert(optionsSource.includes('req.method !== "POST"'));
  assert(optionsSource.includes("allowCredentials,"));
  assert(verifySource.includes("body.ceremonyId"));
  assert(
    verifySource.includes("loadAuthenticationCeremony(supabase, ceremonyId)"),
  );
  assert(verifySource.includes("consumeAuthenticationCeremony("));
  assert(ceremonySource.includes('.from("idempotency_keys")'));
  assert(!ceremonySource.includes("webauthn_authentication_challenges"));
  assert(portalSource.includes("ceremonyId,"));
});
