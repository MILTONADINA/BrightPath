// Regression tests for R44-01: the provider connection-test edge functions
// (test-stripe-connection, test-mpesa-connection, test-sms-connection,
// test-email-connection, test-whatsapp-connection) MUST verify the caller's JWT
// (and, where they touch platform secrets, require platform_admin) instead of
// merely checking that an Authorization header is present.
//
// Before the fix every function did only `if (!authHeader) 401` and then read
// PLATFORM secrets. The public anon/publishable key is a structurally valid JWT
// that satisfies verify_jwt=true, so any anon-key holder / low-privilege user
// could invoke them — test-stripe-connection disclosed the platform Stripe
// account identity, and the others could probe outbound using the platform
// provider credentials.
//
// These cases assert the shared control point fails CLOSED:
//   - missing Authorization header            -> verifyUser error 401
//   - the public anon key                      -> verifyUser error 401 (NOT a user)
//   - an invalid/expired user JWT             -> verifyUser error 401
//   - a valid user                            -> verifyUser { userId }
//   - isPlatformAdmin only true for the       (non-admin -> false; this is what
//     platform_admin role                      gates test-stripe's 403)
// and invoke test-stripe-connection so that a missing or anon-key caller and a
// non-platform-admin are refused before any Stripe call. The abandoned
// header-only `if (!authHeader)` gate is checked statically for test-sms-connection.
//
// Run: deno test --allow-env --allow-read \
//   supabase/functions/test-stripe-connection/index_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  isPlatformAdmin,
  PlatformRoleLookupUnavailableError,
  serviceClient,
  verifyUser,
} from "../_shared/test-connection-auth.ts";
import { handleTestStripeConnection } from "./index.ts";

const ANON_KEY = "anon-stub-key";
const SERVICE_KEY = "service-stub-key";

type Scenario = {
  /** null => getUser() returns no user (invalid/expired token). */
  user: { id: string } | null;
  /**
   * The caller's user_roles rows. The stub evaluates the PostgREST predicates
   * isPlatformAdmin sends (role in, tenant_id/organization_id is null), so a
   * count of 0 (no admitting row) makes isPlatformAdmin fail closed.
   */
  roles: RoleRow[];
  /** Stripe's answer to every api.stripe.com request; default is a 200 account. */
  stripe?: { status: number; body: unknown };
};

interface RoleRow {
  role: string;
  tenant_id: string | null;
  organization_id: string | null;
}

const roleRow = (
  role: string,
  scope: Partial<Pick<RoleRow, "tenant_id" | "organization_id">> = {},
): RoleRow => ({ role, tenant_id: null, organization_id: null, ...scope });

/** Counts the rows the request's predicates select (user_roles stand-in). */
function countMatching(url: string, rows: RoleRow[]): number {
  const params = new URL(url).searchParams;
  return rows.filter((row) => {
    for (const column of ["tenant_id", "organization_id"] as const) {
      if (params.get(column) === "is.null" && row[column] !== null) {
        return false;
      }
    }
    const role = params.get("role");
    if (role?.startsWith("in.(") && role.endsWith(")")) {
      return role.slice(4, -1).split(",").includes(row.role);
    }
    return role === null;
  }).length;
}

const realFetch = globalThis.fetch;

// Requests the handler sent to api.stripe.com; reset for every installed stub.
let stripeCalls: string[] = [];

const STRIPE_ACCOUNT = {
  object: "account",
  business_profile: { name: "BrightPath Test" },
  email: "ops@example.test",
  country: "KE",
};

function installFetchStub(s: Scenario) {
  stripeCalls = [];
  globalThis.fetch = ((input: Request | URL | string) => {
    const url = typeof input === "string"
      ? input
      : input instanceof URL
      ? input.toString()
      : input.url;

    if (url.startsWith("https://api.stripe.com/")) {
      stripeCalls.push(url);
      const reply = s.stripe ?? { status: 200, body: STRIPE_ACCOUNT };
      return Promise.resolve(
        new Response(JSON.stringify(reply.body), {
          status: reply.status,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }

    if (url.includes("/auth/v1/user")) {
      if (!s.user) {
        return Promise.resolve(
          new Response(JSON.stringify({ msg: "invalid token" }), {
            status: 401,
          }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ id: s.user.id, aud: "authenticated" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }

    if (url.includes("/rest/v1/profiles")) {
      // verifyUser (INV-SEC-040) reads the caller's profile; an active,
      // tenant-bound profile by default.
      return Promise.resolve(
        new Response(JSON.stringify({ tenant_id: "t1", status: "active" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }

    if (url.includes("/rest/v1/tenants")) {
      return Promise.resolve(
        new Response(JSON.stringify({ status: "active", is_active: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }

    if (url.includes("/rest/v1/user_roles")) {
      // isPlatformAdmin uses a head+exact count query; supabase-js reads the
      // count from the `content-range` response header (`*/N`).
      const count = countMatching(url, s.roles);
      return Promise.resolve(
        new Response(null, {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "content-range": `*/${count}`,
          },
        }),
      );
    }

    return Promise.resolve(new Response("{}", { status: 200 }));
  }) as typeof fetch;
}

function restoreFetch() {
  globalThis.fetch = realFetch;
}

function setEnv() {
  Deno.env.set("SUPABASE_URL", "https://stub.supabase.co");
  Deno.env.set("SUPABASE_ANON_KEY", ANON_KEY);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE_KEY);
}

const reqWith = (auth?: string) =>
  new Request("https://fn.local/test", {
    method: "POST",
    headers: auth ? { Authorization: auth } : {},
    body: "{}",
  });

// ---- verifyUser: authN fails closed ----------------------------------------

Deno.test("INV-SEC-038: missing Authorization header -> verifyUser 401", async () => {
  setEnv();
  installFetchStub({ user: { id: "u1" }, roles: [roleRow("platform_admin")] });
  try {
    const res = await verifyUser(reqWith(undefined));
    assert("error" in res);
    assertEquals((res as { status: number }).status, 401);
  } finally {
    restoreFetch();
  }
});

Deno.test("INV-SEC-038: the public anon key is rejected 401 (it is NOT a user)", async () => {
  setEnv();
  // The anon key is a structurally valid JWT — the pre-fix code treated its
  // mere presence as auth. The gate must reject it before touching any secret.
  installFetchStub({ user: null, roles: [] });
  try {
    const res = await verifyUser(reqWith(`Bearer ${ANON_KEY}`));
    assert("error" in res);
    assertEquals((res as { status: number }).status, 401);
  } finally {
    restoreFetch();
  }
});

Deno.test("INV-SEC-038: an invalid/expired user JWT is rejected 401", async () => {
  setEnv();
  installFetchStub({ user: null, roles: [] });
  try {
    const res = await verifyUser(reqWith("Bearer garbage-or-expired"));
    assert("error" in res);
    assertEquals((res as { status: number }).status, 401);
  } finally {
    restoreFetch();
  }
});

Deno.test("INV-SEC-038: a valid user JWT resolves to { userId }", async () => {
  setEnv();
  installFetchStub({ user: { id: "u9" }, roles: [roleRow("admin")] });
  try {
    const res = await verifyUser(reqWith("Bearer valid-user"));
    assert(!("error" in res));
    assertEquals((res as { userId: string }).userId, "u9");
  } finally {
    restoreFetch();
  }
});

// ---- isPlatformAdmin: authZ for the platform-secret disclosure -------------

Deno.test("INV-SEC-039: isPlatformAdmin true only for the platform_admin role", async () => {
  setEnv();
  installFetchStub({ user: { id: "pa" }, roles: [roleRow("platform_admin")] });
  try {
    assert(await isPlatformAdmin(serviceClient(), "pa"));
  } finally {
    restoreFetch();
  }
});

Deno.test("INV-SEC-039: canonical super_admin alias has platform-admin access", async () => {
  setEnv();
  installFetchStub({ user: { id: "super" }, roles: [roleRow("super_admin")] });
  try {
    assert(await isPlatformAdmin(serviceClient(), "super"));
  } finally {
    restoreFetch();
  }
});

Deno.test("INV-SEC-039: a non-platform-admin user is NOT a platform admin (403 for test-stripe)", async () => {
  setEnv();
  // An ordinary tenant admin (or any other role) must not disclose the platform
  // Stripe account identity. This is exactly what gates test-stripe's 403.
  for (const role of ["admin", "owner", "teacher", "student", "parent"]) {
    installFetchStub({ user: { id: "u" }, roles: [roleRow(role)] });
    try {
      assertFalse(
        await isPlatformAdmin(serviceClient(), "u"),
        `role ${role} must not be treated as platform_admin`,
      );
    } finally {
      restoreFetch();
    }
  }
});

Deno.test("INV-SEC-039: a platform-labelled row with any tenant or school scope is not a platform admin (the null/null predicate is exercised)", async () => {
  setEnv();
  for (
    const roles of [
      [roleRow("platform_admin", { tenant_id: "t1" })],
      [roleRow("super_admin", { organization_id: "school-1" })],
      [roleRow("platform_admin", { tenant_id: "t1", organization_id: "s1" })],
      [roleRow("admin")],
    ]
  ) {
    installFetchStub({ user: { id: "u" }, roles });
    try {
      assertFalse(
        await isPlatformAdmin(serviceClient(), "u"),
        JSON.stringify(roles),
      );
    } finally {
      restoreFetch();
    }
  }
});

Deno.test("INV-SEC-039: a missing profile fails closed (not a platform admin)", async () => {
  setEnv();
  installFetchStub({ user: { id: "u" }, roles: [] });
  try {
    assertFalse(await isPlatformAdmin(serviceClient(), "u"));
  } finally {
    restoreFetch();
  }
});

Deno.test("INV-SEC-039: an unavailable platform-role lookup has a typed outage identity", async () => {
  let thrown: unknown;
  try {
    await isPlatformAdmin(
      {
        from: () => ({
          select: () => ({
            eq: () => ({
              is: () => ({
                is: () => ({
                  in: () =>
                    Promise.resolve({
                      count: null,
                      error: { message: "down" },
                    }),
                }),
              }),
            }),
          }),
        }),
      } as never,
      "platform-user",
    );
  } catch (error) {
    thrown = error;
  }
  assert(thrown instanceof PlatformRoleLookupUnavailableError);
});

// ---- static source assertions: test-sms-connection only ---------------------
// The other four connection handlers are invoked behaviourally in their own
// tests (test-stripe below; the handler_test.ts files for mpesa, email and
// whatsapp), which assert these guarantees on the response.

const functionsDir = new URL("../", import.meta.url);
const CONNECTION_FNS = ["test-sms-connection"];

async function read(fn: string): Promise<string> {
  return await Deno.readTextFile(new URL(`${fn}/index.ts`, functionsDir));
}

for (const fn of CONNECTION_FNS) {
  Deno.test(`INV-SEC-038: ${fn} verifies the user via the shared gate`, async () => {
    const src = await read(fn);
    assert(
      src.includes('from "../_shared/test-connection-auth.ts"') &&
        src.includes("verifyUser"),
      `${fn} must import + call verifyUser`,
    );
  });

  Deno.test(`INV-SEC-038: ${fn} drops the header-presence-only check`, async () => {
    const src = await read(fn);
    // The abandoned `if (!authHeader)` gate (presence-only auth) must be gone.
    assertFalse(
      /if\s*\(\s*!authHeader\s*\)/.test(src),
      `${fn} must not gate on header presence alone`,
    );
  });

  Deno.test(`INV-SEC-039: ${fn} requires platform_admin before touching platform secrets`, async () => {
    const src = await read(fn);
    assert(
      src.includes("isPlatformAdmin"),
      `${fn} must gate the platform-secret path behind isPlatformAdmin`,
    );
  });
}

// ---- behavioural: test-stripe-connection invoked with a stubbed network ------

const USER_BEARER = "Bearer user-token-stub";
const STRIPE_SECRET = "sk_test_stub_secret";
const admit = () => Promise.resolve(null);
const PLATFORM_ADMIN = {
  user: { id: "pa" },
  roles: [roleRow("platform_admin")],
};

function setStripeKey(value: string | null) {
  if (value === null) Deno.env.delete("STRIPE_SECRET_KEY");
  else Deno.env.set("STRIPE_SECRET_KEY", value);
}

Deno.test("INV-SEC-038: test-stripe-connection with no Authorization is a 401 and never calls Stripe", async () => {
  setEnv();
  setStripeKey(STRIPE_SECRET);
  installFetchStub(PLATFORM_ADMIN);
  try {
    const res = await handleTestStripeConnection(reqWith(undefined), admit);
    assertEquals(res.status, 401);
    assertEquals((await res.json()).error, "Missing authorization header");
    assertEquals(stripeCalls.length, 0);
  } finally {
    restoreFetch();
    setStripeKey(null);
  }
});

Deno.test("INV-SEC-038: test-stripe-connection rejects the public anon key with a 401 and never calls Stripe", async () => {
  setEnv();
  setStripeKey(STRIPE_SECRET);
  installFetchStub(PLATFORM_ADMIN);
  try {
    const res = await handleTestStripeConnection(
      reqWith(`Bearer ${ANON_KEY}`),
      admit,
    );
    assertEquals(res.status, 401);
    assertEquals((await res.json()).error, "Invalid or expired token");
    assertEquals(stripeCalls.length, 0);
  } finally {
    restoreFetch();
    setStripeKey(null);
  }
});

Deno.test("INV-SEC-039: test-stripe-connection refuses a non-platform-admin with 403 and never calls Stripe", async () => {
  setEnv();
  setStripeKey(STRIPE_SECRET);
  try {
    // An ordinary tenant admin, and a platform-labelled row scoped to a tenant.
    for (
      const roles of [
        [roleRow("admin")],
        [roleRow("platform_admin", { tenant_id: "t1" })],
      ]
    ) {
      installFetchStub({ user: { id: "u" }, roles });
      try {
        const res = await handleTestStripeConnection(
          reqWith(USER_BEARER),
          admit,
        );
        assertEquals(res.status, 403, JSON.stringify(roles));
        assertEquals((await res.json()).error, "Forbidden");
        assertEquals(stripeCalls.length, 0);
      } finally {
        restoreFetch();
      }
    }
  } finally {
    setStripeKey(null);
  }
});

Deno.test("INV-SEC-039: test-stripe-connection with no Stripe key answers configured:false and never calls Stripe", async () => {
  setEnv();
  setStripeKey(null);
  installFetchStub(PLATFORM_ADMIN);
  try {
    const res = await handleTestStripeConnection(reqWith(USER_BEARER), admit);
    assertEquals(res.status, 200);
    assertEquals(await res.json(), {
      success: false,
      configured: false,
      message: "Stripe credentials not configured",
    });
    assertEquals(stripeCalls.length, 0);
  } finally {
    restoreFetch();
  }
});

Deno.test("INV-SEC-039: a platform admin's Stripe probe reports the account summary and never echoes the secret key", async () => {
  setEnv();
  setStripeKey(STRIPE_SECRET);
  installFetchStub(PLATFORM_ADMIN);
  try {
    const res = await handleTestStripeConnection(reqWith(USER_BEARER), admit);
    const text = await res.text();
    assertEquals(res.status, 200);
    assertEquals(JSON.parse(text), {
      success: true,
      configured: true,
      message: "Stripe connection successful",
      account_name: "BrightPath Test",
      country: "KE",
    });
    assertEquals(stripeCalls.length, 1);
    assert(stripeCalls[0].endsWith("/v1/account"));
    assertFalse(text.includes(STRIPE_SECRET));
  } finally {
    restoreFetch();
    setStripeKey(null);
  }
});

Deno.test("INV-SEC-042: a Stripe rejection is the generic 200 failure; neither the provider text nor the key is returned", async () => {
  setEnv();
  setStripeKey(STRIPE_SECRET);
  installFetchStub({
    ...PLATFORM_ADMIN,
    stripe: {
      status: 401,
      body: {
        error: {
          type: "invalid_request_error",
          message: `Invalid API Key provided: ${STRIPE_SECRET}`,
        },
      },
    },
  });
  try {
    const res = await handleTestStripeConnection(reqWith(USER_BEARER), admit);
    const text = await res.text();
    assertEquals(res.status, 200);
    assertEquals(JSON.parse(text), {
      success: false,
      configured: true,
      message: "Stripe connection failed",
      error: "Connection test failed",
    });
    assertFalse(text.includes(STRIPE_SECRET));
    assertFalse(text.includes("Invalid API Key"));
    assertEquals(stripeCalls.length, 1);
  } finally {
    restoreFetch();
    setStripeKey(null);
  }
});

Deno.test("INV-SEC-041: a rate-limited caller gets the 429 and Stripe is never called", async () => {
  setEnv();
  setStripeKey(STRIPE_SECRET);
  installFetchStub(PLATFORM_ADMIN);
  try {
    const res = await handleTestStripeConnection(
      reqWith(USER_BEARER),
      () => Promise.resolve(new Response(null, { status: 429 })),
    );
    assertEquals(res.status, 429);
    assertEquals(stripeCalls.length, 0);
  } finally {
    restoreFetch();
    setStripeKey(null);
  }
});
