// INV-SEC-039 / INV-SEC-040 / INV-SEC-041: the provider connection-test edge
// functions admit a platform role only as a tenant-less, school-less grant,
// reject disabled accounts and inactive tenants, and rate-limit every caller.
//
// Run: bash scripts/test-edge-functions.sh \
//   supabase/functions/_shared/connection-test-guards_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  CONNECTION_TEST_LIMIT,
  CONNECTION_TEST_WINDOW_MS,
  connectionTestRateLimitResponse,
} from "./connection-test-rate-limit.ts";
import type { reserveRateLimitedAction } from "./identifier-rate-limit.ts";
import {
  isPlatformAdmin,
  serviceClient,
  verifyUser,
} from "./test-connection-auth.ts";

const ANON_KEY = "anon-stub-key";
const SERVICE_KEY = "service-stub-key";
const realFetch = globalThis.fetch;

interface World {
  profile?: Record<string, unknown> | null;
  profileError?: boolean;
  tenant?: Record<string, unknown> | null;
  tenantError?: boolean;
  /** Row count a user_roles probe reports (stub ignores the predicates). */
  roleCount?: number;
  roleError?: boolean;
  /** Request URLs seen, for predicate assertions. */
  seen: string[];
}

function install(world: World) {
  globalThis.fetch = ((input: Request | URL | string) => {
    const url = typeof input === "string"
      ? input
      : input instanceof URL
      ? input.toString()
      : input.url;
    world.seen.push(url);
    const json = (body: unknown, status = 200) =>
      Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { "Content-Type": "application/json" },
        }),
      );
    if (url.includes("/auth/v1/user")) {
      return json({ id: "user-1", aud: "authenticated" });
    }
    if (url.includes("/rest/v1/profiles")) {
      if (world.profileError) return json({ message: "down" }, 500);
      return json(world.profile ? [world.profile] : []);
    }
    if (url.includes("/rest/v1/tenants")) {
      if (world.tenantError) return json({ message: "down" }, 500);
      return json(world.tenant ? [world.tenant] : []);
    }
    if (url.includes("/rest/v1/user_roles")) {
      if (world.roleError) return json({ message: "down" }, 500);
      return Promise.resolve(
        new Response(null, {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "content-range": `*/${world.roleCount ?? 0}`,
          },
        }),
      );
    }
    return json({});
  }) as typeof fetch;
}

async function withWorld<T>(
  overrides: Partial<World>,
  run: (world: World) => Promise<T>,
): Promise<T> {
  Deno.env.set("SUPABASE_URL", "https://stub.supabase.co");
  Deno.env.set("SUPABASE_ANON_KEY", ANON_KEY);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE_KEY);
  const world: World = { seen: [], ...overrides };
  install(world);
  try {
    return await run(world);
  } finally {
    globalThis.fetch = realFetch;
  }
}

const request = () =>
  new Request("https://fn.local/test", {
    method: "POST",
    headers: { Authorization: "Bearer valid-user" },
    body: "{}",
  });

const ACTIVE = { tenant_id: "tenant-1", status: "active" };
const ACTIVE_TENANT = { status: "active", is_active: true };

// ---- INV-SEC-039: platform role is a tenant-less, school-less grant --------

Deno.test("INV-SEC-039: isPlatformAdmin probes only tenant-less, school-less rows", async () => {
  await withWorld({ roleCount: 1 }, async (world) => {
    assert(await isPlatformAdmin(serviceClient(), "user-1"));
    const probe = world.seen.find((url) => url.includes("/rest/v1/user_roles"));
    assert(probe, "user_roles must be probed");
    assert(
      probe.includes("tenant_id=is.null"),
      `probe must require tenant_id IS NULL: ${probe}`,
    );
    assert(
      probe.includes("school_id=is.null"),
      `probe must require school_id IS NULL: ${probe}`,
    );
  });
});

// ---- INV-SEC-040: disabled profile / tenant rejected -----------------------

Deno.test("INV-SEC-040: verifyUser admits an active profile in an active tenant", async () => {
  await withWorld({ profile: ACTIVE, tenant: ACTIVE_TENANT }, async () => {
    assertEquals(await verifyUser(request()), { userId: "user-1" });
  });
});

Deno.test("INV-SEC-040: verifyUser rejects locked/suspended/archived/disabled profiles", async () => {
  for (const status of ["locked", "suspended", "archived", "disabled"]) {
    await withWorld(
      { profile: { tenant_id: "tenant-1", status }, tenant: ACTIVE_TENANT },
      async () => {
        const result = await verifyUser(request());
        assert("error" in result, `${status} profile must be rejected`);
        assertEquals(result.status, 401);
      },
    );
  }
});

Deno.test("INV-SEC-040: verifyUser rejects inactive tenants and missing tenant rows", async () => {
  const dead = [
    { status: "suspended", is_active: true },
    { status: "decommissioned", is_active: true },
    { status: "active", is_active: false },
    null,
  ];
  for (const tenant of dead) {
    await withWorld({ profile: ACTIVE, tenant }, async () => {
      const result = await verifyUser(request());
      assert("error" in result, `tenant ${JSON.stringify(tenant)} rejected`);
      assertEquals(result.status, 401);
    });
  }
});

Deno.test("INV-SEC-040: verifyUser rejects a missing profile", async () => {
  await withWorld({ profile: null }, async () => {
    const result = await verifyUser(request());
    assert("error" in result);
    assertEquals(result.status, 401);
  });
});

Deno.test("INV-SEC-040: lifecycle read errors are outages (503), not verdicts", async () => {
  await withWorld({ profileError: true }, async () => {
    const result = await verifyUser(request());
    assert("error" in result);
    assertEquals(result.status, 503);
  });
  await withWorld(
    { profile: ACTIVE, tenantError: true },
    async () => {
      const result = await verifyUser(request());
      assert("error" in result);
      assertEquals(result.status, 503);
    },
  );
});

Deno.test("INV-SEC-040: a tenant-less profile needs the tenant-less platform grant", async () => {
  const tenantless = { tenant_id: null, status: "active" };
  await withWorld({ profile: tenantless, roleCount: 0 }, async () => {
    const result = await verifyUser(request());
    assert("error" in result);
    assertEquals(result.status, 403);
  });
  await withWorld({ profile: tenantless, roleCount: 1 }, async () => {
    assertEquals(await verifyUser(request()), { userId: "user-1" });
  });
  await withWorld({ profile: tenantless, roleError: true }, async () => {
    const result = await verifyUser(request());
    assert("error" in result);
    assertEquals(result.status, 503);
  });
});

// ---- INV-SEC-041: per-caller rate limit ------------------------------------

type ReserveOptions = Parameters<typeof reserveRateLimitedAction>[0];

function dependencies(
  outcome: "allow" | "limit" | "throw",
  calls: ReserveOptions[],
) {
  const reserveAction = ((options: ReserveOptions) => {
    calls.push(options);
    if (outcome === "throw") return Promise.reject(new Error("counter down"));
    return Promise.resolve(
      outcome === "allow"
        ? { allowed: true, value: true }
        : { allowed: false, reason: "limit" },
    );
  }) as typeof reserveRateLimitedAction;
  return { store: () => ({}) as never, reserveAction };
}

Deno.test("INV-SEC-041: an allowed caller proceeds and is charged per user and function", async () => {
  const calls: ReserveOptions[] = [];
  const response = await connectionTestRateLimitResponse(
    request(),
    "test-mpesa-connection",
    "user-1",
    dependencies("allow", calls),
  );
  assertEquals(response, null);
  assertEquals(calls.length, 1);
  assertEquals(calls[0].namespace, "connection-test:test-mpesa-connection");
  assertEquals(calls[0].identifier, "user-1");
  assertEquals(calls[0].limit, CONNECTION_TEST_LIMIT);
  assertEquals(calls[0].windowMs, CONNECTION_TEST_WINDOW_MS);
});

Deno.test("INV-SEC-041: an exhausted caller gets 429 with Retry-After", async () => {
  const response = await connectionTestRateLimitResponse(
    request(),
    "test-email-connection",
    "user-1",
    dependencies("limit", []),
  );
  assert(response);
  assertEquals(response.status, 429);
  assertEquals(
    response.headers.get("Retry-After"),
    String(CONNECTION_TEST_WINDOW_MS / 1000),
  );
});

Deno.test("INV-SEC-041: a counter outage fails closed with 503", async () => {
  const response = await connectionTestRateLimitResponse(
    request(),
    "test-email-connection",
    "user-1",
    dependencies("throw", []),
  );
  assert(response);
  assertEquals(response.status, 503);
});

const functionsDir = new URL("../", import.meta.url);
for (
  const fn of [
    "test-stripe-connection",
    "test-mpesa-connection",
    "test-sms-connection",
    "test-email-connection",
    "test-whatsapp-connection",
  ]
) {
  Deno.test(`INV-SEC-041: ${fn} rate-limits after authentication and before any provider probe`, async () => {
    const src = await Deno.readTextFile(
      new URL(`${fn}/index.ts`, functionsDir),
    );
    const verify = src.indexOf("await verifyUser(req)");
    const limit = src.indexOf("connectionTestRateLimitResponse(");
    const probe = src.indexOf("fetch(");
    assert(
      verify >= 0 && limit > verify,
      `${fn} must rate-limit after verifyUser`,
    );
    assert(
      src.includes("if (limited) return limited;"),
      `${fn} must return the limit response`,
    );
    assertFalse(
      probe >= 0 && probe < limit,
      `${fn} must not probe before the limit`,
    );
  });
}
