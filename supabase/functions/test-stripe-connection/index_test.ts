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
// and statically assert each of the 5 source files wires verifyUser, that
// test-stripe additionally requires isPlatformAdmin, and that the abandoned
// header-only `if (!authHeader)` gate is gone.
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

function installFetchStub(s: Scenario) {
  globalThis.fetch = ((input: Request | URL | string) => {
    const url = typeof input === "string"
      ? input
      : input instanceof URL
      ? input.toString()
      : input.url;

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

// ---- static source assertions: the 5 functions wire the gate ---------------

const functionsDir = new URL("../", import.meta.url);
const CONNECTION_FNS = [
  "test-stripe-connection",
  "test-mpesa-connection",
  "test-sms-connection",
  "test-email-connection",
  "test-whatsapp-connection",
];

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

// test-stripe-connection discloses the platform Stripe account identity, so it
// must reject a non-platform-admin with 403 unconditionally (no body-cred path).
Deno.test("INV-SEC-039: test-stripe-connection returns 403 for a non-platform-admin", async () => {
  const src = await read("test-stripe-connection");
  assert(
    /isPlatformAdmin\([\s\S]*?\)\)\s*\)\s*\{[\s\S]*?connectionTestRefusal\(req, "forbidden"\)/
      .test(src),
    "test-stripe-connection must 403 when the caller is not a platform_admin",
  );
});

// test-mpesa-connection must stop reflecting the raw Safaricom error text.
Deno.test("INV-SEC-038: test-mpesa-connection does not reflect the raw provider error", async () => {
  const src = await read("test-mpesa-connection");
  // The failure branch must return the generic message, not the raw body.
  assert(
    src.includes('error: "Connection test failed"'),
    "test-mpesa-connection must return a generic error, not the provider text",
  );
  assertFalse(
    /error,\s*\n/.test(src) &&
      /const error = await response\.text\(\)/.test(src),
    "test-mpesa-connection must not echo the raw response text as `error`",
  );
});
