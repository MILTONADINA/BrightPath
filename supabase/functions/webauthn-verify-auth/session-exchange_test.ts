import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  issuePasskeySessionExchange,
  PasskeySessionExchangeError,
} from "./session-exchange.ts";

function fakeDb(options: {
  profile?: Record<string, unknown> | null;
  profileError?: unknown;
  tenant?: Record<string, unknown> | null;
  tenantError?: unknown;
  grantError?: unknown;
  tokenHash?: string | null;
} = {}) {
  let grantCalls = 0;
  const db = {
    from(table: string) {
      const result = table === "profiles"
        ? {
          data: options.profile === undefined
            ? {
              id: "user-1",
              email: "learner@example.test",
              status: "active",
              tenant_id: "tenant-1",
            }
            : options.profile,
          error: options.profileError ?? null,
        }
        : {
          data: options.tenant === undefined
            ? { status: "active", is_active: true }
            : options.tenant,
          error: options.tenantError ?? null,
        };
      const chain = {
        select() {
          return chain;
        },
        eq() {
          return chain;
        },
        maybeSingle() {
          return Promise.resolve(result);
        },
      };
      return chain;
    },
    auth: {
      admin: {
        generateLink(params: { type: string; email: string }) {
          grantCalls += 1;
          assertEquals(params, {
            type: "magiclink",
            email: "learner@example.test",
          });
          return Promise.resolve({
            data: {
              properties: {
                hashed_token: options.tokenHash === undefined
                  ? "one-use-token-hash"
                  : options.tokenHash,
              },
            },
            error: options.grantError ?? null,
          });
        },
      },
    },
  };
  return { db, grantCalls: () => grantCalls };
}

Deno.test("a verified passkey receives a canonical one-use session exchange", async () => {
  const fake = fakeDb();
  const grant = await issuePasskeySessionExchange({
    db: fake.db,
    userId: "user-1",
    credentialId: "credential-1",
    ceremonyId: "ceremony-1",
  });
  assertEquals(grant, {
    tokenHash: "one-use-token-hash",
    type: "magiclink",
  });
  assertEquals(fake.grantCalls(), 1);
});

Deno.test("disabled accounts cannot mint a passkey session exchange", async () => {
  const fake = fakeDb({
    profile: {
      id: "user-1",
      email: "learner@example.test",
      status: "suspended",
      tenant_id: "tenant-1",
    },
  });
  const error = await assertRejects(
    () =>
      issuePasskeySessionExchange({
        db: fake.db,
        userId: "user-1",
        credentialId: "credential-1",
        ceremonyId: "ceremony-1",
      }),
    PasskeySessionExchangeError,
    "Account is not active",
  );
  assertEquals(error.status, 401);
  assertEquals(fake.grantCalls(), 0);
});

Deno.test("resolved grant failures are unavailable, never authentication success", async () => {
  const fake = fakeDb({ grantError: { message: "auth outage" } });
  const error = await assertRejects(
    () =>
      issuePasskeySessionExchange({
        db: fake.db,
        userId: "user-1",
        credentialId: "credential-1",
        ceremonyId: "ceremony-1",
      }),
    PasskeySessionExchangeError,
    "grant unavailable",
  );
  assertEquals(error.status, 503);
});

Deno.test("the handler issues only after assertion commit and the portal creates no provider session", async () => {
  const [handler, portal] = await Promise.all([
    Deno.readTextFile(new URL("./index.ts", import.meta.url)),
    Deno.readTextFile(
      new URL("../../../apps/portal/src/lib/auth/passkey.ts", import.meta.url),
    ),
  ]);
  assert(
    handler.indexOf("issuePasskeySessionExchange({") >
      handler.indexOf("if (!updated || updated.length === 0)"),
  );
  assert(!handler.includes("message: \"Authentication successful\""));
  // FR-011 / O-05-1: passkey sign-in is off in release 1 and the browser
  // never finishes a provider session (the verifyOtp finish was removed).
  assert(!portal.includes("auth.verifyOtp("));
  assert(!portal.includes("supabase-client"));
  assert(portal.includes("export const PASSKEY_SIGN_IN_ENABLED = false;"));
});
