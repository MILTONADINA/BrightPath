// INV-SEC-039 / INV-SEC-040 / INV-SEC-041 / INV-SEC-042: the provider connection-test edge
// functions admit a platform role only as a tenant-less, organization-less grant,
// reject disabled accounts and inactive tenants, and rate-limit every caller.
//
// Run: bash scripts/test-edge-functions.sh \
//   supabase/functions/_shared/connection-test-guards_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { AUTHORIZATION_UNAVAILABLE_BODY } from "./platform-role-outage.ts";
import { CONNECTION_TEST_REFUSALS } from "./connection-test-responses.ts";
import {
  CONNECTION_TEST_LIMIT,
  CONNECTION_TEST_WINDOW_MS,
  connectionTestRateLimitResponse,
} from "./connection-test-rate-limit.ts";
import type { ConnectionTestRateLimiter } from "./connection-test-rate-limit.ts";
import type { reserveRateLimitedAction } from "./identifier-rate-limit.ts";
import {
  authorizationUnavailableResponse,
  platformRoleOutageResponse,
} from "./platform-role-outage.ts";
import { PlatformRoleLookupUnavailableError } from "./test-connection-auth.ts";
import { maySubmitProbeCredentials } from "./connection-test-tenant-admin.ts";
import { handleTestEmailConnection } from "../test-email-connection/index.ts";
import { handleTestMpesaConnection } from "../test-mpesa-connection/index.ts";
import { handleTestSmsConnection } from "../test-sms-connection/index.ts";
import { handleTestStripeConnection } from "../test-stripe-connection/index.ts";
import { handleTestWhatsappConnection } from "../test-whatsapp-connection/index.ts";
import {
  isPlatformAdmin,
  serviceClient,
  verifyUser,
} from "./test-connection-auth.ts";

const ANON_KEY = "anon-stub-key";
const SERVICE_KEY = "service-stub-key";
const realFetch = globalThis.fetch;

interface RoleRow {
  user_id: string;
  role: string;
  tenant_id: string | null;
  organization_id: string | null;
}

/** Columns of public.user_roles after migration 20260504000001. */
const USER_ROLES_COLUMNS: string[] = [
  "user_id",
  "tenant_id",
  "organization_id",
  "role",
];

class UnknownColumnError extends Error {
  constructor(column: string) {
    super(`42703: column user_roles.${column} does not exist`);
  }
}

class InvalidUuidError extends Error {
  constructor(column: string) {
    super(`22P02: invalid input syntax for type uuid: "null" (${column})`);
  }
}

/** Evaluates the eq./is.null/in.() predicates the code under test sent. */
function matchingRoles(url: string, rows: RoleRow[]): RoleRow[] {
  const params = new URL(url).searchParams;
  // PostgREST answers a filter on a column the table lacks with 42703.
  for (const key of params.keys()) {
    if (key !== "select" && !USER_ROLES_COLUMNS.includes(key)) {
      throw new UnknownColumnError(key);
    }
  }
  return rows.filter((row) => {
    for (
      const column of [
        "user_id",
        "tenant_id",
        "organization_id",
        "role",
      ] as const
    ) {
      const predicate = params.get(column);
      if (predicate === null) continue;
      const value = row[column];
      if (predicate === "is.null") {
        if (value !== null) return false;
      } else if (predicate.startsWith("eq.")) {
        // A uuid column cannot be compared with the literal "null"; PostgREST
        // answers 22P02, which the code under test must treat as an outage.
        if (
          predicate === "eq.null" && column !== "role"
        ) throw new InvalidUuidError(column);
        if (value !== predicate.slice(3)) return false;
      } else if (predicate.startsWith("in.(") && predicate.endsWith(")")) {
        const allowed = predicate.slice(4, -1).split(",");
        if (value === null || !allowed.includes(value)) return false;
      } else {
        throw new Error(`unsupported predicate ${column}=${predicate}`);
      }
    }
    return true;
  });
}

interface World {
  profile?: Record<string, unknown> | null;
  profileError?: boolean;
  tenant?: Record<string, unknown> | null;
  tenantError?: boolean;
  /** user_roles rows; the stub evaluates the request's PostgREST predicates. */
  roles?: RoleRow[];
  roleError?: boolean;
  /** Fail only the non-count `select("role")` read (the tenant probe). */
  tenantRoleReadError?: boolean;
  /** Fail every profiles read from this 1-based call number onward. */
  profileErrorFromRead?: number;
  /**
   * When set, the stub serves the usage_counters table and the
   * increment_usage_counter RPC from this map (counter_key -> period_start ->
   * count), so the real rate limiter runs end to end.
   */
  counters?: Map<string, Map<string, number>>;
  /** Make the auth server reject the bearer token. */
  authFails?: boolean;
  /** Make the auth server answer 500 (an outage, not a verdict). */
  authDown?: boolean;
  /** Make the network call to the auth server throw. */
  authThrows?: boolean;
  /** Request URLs seen, for predicate assertions. */
  seen: string[];
}

function install(world: World) {
  let profileReads = 0;
  globalThis.fetch = ((input: Request | URL | string, init?: RequestInit) => {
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
      if (world.authThrows) return Promise.reject(new TypeError("net down"));
      if (world.authDown) return json({ message: "auth down" }, 500);
      if (world.authFails) return json({ message: "bad jwt" }, 401);
      return json({ id: "user-1", aud: "authenticated" });
    }
    if (url.includes("/rest/v1/profiles")) {
      profileReads++;
      if (world.profileError) return json({ message: "down" }, 500);
      if (
        world.profileErrorFromRead !== undefined &&
        profileReads >= world.profileErrorFromRead
      ) {
        return json({ message: "down" }, 500);
      }
      const served = world.profile;
      // Honour the archived_at IS NULL filter the way PostgREST would.
      const archivedFilter = new URL(url).searchParams.get("archived_at");
      if (
        archivedFilter === "is.null" && served &&
        served.archived_at !== null && served.archived_at !== undefined
      ) return json([]);
      return json(served ? [served] : []);
    }
    if (url.includes("/rest/v1/tenants")) {
      if (world.tenantError) return json({ message: "down" }, 500);
      return json(world.tenant ? [world.tenant] : []);
    }
    if (url.includes("/rest/v1/user_roles")) {
      if (world.roleError) return json({ message: "down" }, 500);
      let matchedRows: RoleRow[];
      try {
        matchedRows = matchingRoles(url, world.roles ?? []);
      } catch (error) {
        if (error instanceof UnknownColumnError) {
          return json({ code: "42703", message: error.message }, 400);
        }
        if (error instanceof InvalidUuidError) {
          return json({ code: "22P02", message: error.message }, 400);
        }
        throw error;
      }
      const matched = matchedRows.length;
      if (init?.method !== "HEAD") {
        if (world.tenantRoleReadError) return json({ message: "down" }, 500);
        return json(matchedRows.map((row) => ({ role: row.role })));
      }
      return Promise.resolve(
        new Response(null, {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "content-range": `*/${matched}`,
          },
        }),
      );
    }
    if (world.counters) {
      const counterResponse = serveCounters(world.counters, url, init);
      if (counterResponse) return counterResponse;
    }
    return json({});
  }) as typeof fetch;
}

/** Minimal PostgREST stand-in for increment_usage_counter + usage_counters. */
function serveCounters(
  counters: Map<string, Map<string, number>>,
  url: string,
  init?: RequestInit,
): Promise<Response> | null {
  const parsed = new URL(url);
  const respond = (body: unknown, headers: Record<string, string> = {}) =>
    Promise.resolve(
      new Response(body === undefined ? null : JSON.stringify(body), {
        status: body === undefined ? 204 : 200,
        headers: { "Content-Type": "application/json", ...headers },
      }),
    );
  if (parsed.pathname.endsWith("/rpc/increment_usage_counter")) {
    const args = JSON.parse(String(init?.body));
    const buckets = counters.get(args.p_counter_key) ??
      new Map<string, number>();
    buckets.set(
      args.p_period_start,
      (buckets.get(args.p_period_start) ?? 0) + args.p_increment,
    );
    counters.set(args.p_counter_key, buckets);
    return respond(null);
  }
  if (!parsed.pathname.endsWith("/rest/v1/usage_counters")) return null;
  const key = (parsed.searchParams.get("counter_key") ?? "").replace(
    /^eq\./,
    "",
  );
  if (init?.method === "DELETE") return respond(undefined);
  const rows = [...(counters.get(key) ?? new Map<string, number>()).values()]
    .map((count_value) => ({ count_value }));
  return respond(rows, {
    "content-range": rows.length === 0
      ? "*/0"
      : `0-${rows.length - 1}/${rows.length}`,
  });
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

// ---- INV-SEC-039: platform role is a tenant-less, organization-less grant --------

const grant = (
  role: string,
  scope: Partial<Pick<RoleRow, "tenant_id" | "organization_id">> = {},
): RoleRow => ({
  user_id: "user-1",
  role,
  tenant_id: null,
  organization_id: null,
  ...scope,
});

async function platformVerdict(roles: RoleRow[]): Promise<boolean> {
  return await withWorld(
    { roles },
    () => isPlatformAdmin(serviceClient(), "user-1"),
  );
}

Deno.test("INV-SEC-039: tenant-less, organization-less platform_admin/super_admin rows are platform authority", async () => {
  assert(await platformVerdict([grant("platform_admin")]));
  assert(await platformVerdict([grant("super_admin")]));
});

Deno.test("INV-SEC-039: a tenant- or school-scoped platform-labelled row is never platform authority", async () => {
  for (const role of ["platform_admin", "super_admin"]) {
    assertFalse(
      await platformVerdict([grant(role, { tenant_id: "tenant-1" })]),
      `${role} with tenant_id`,
    );
    assertFalse(
      await platformVerdict([grant(role, { organization_id: "school-1" })]),
      `${role} with organization_id`,
    );
    assertFalse(
      await platformVerdict([
        grant(role, { tenant_id: "tenant-1", organization_id: "school-1" }),
      ]),
      `${role} with tenant_id and organization_id`,
    );
  }
});

Deno.test("INV-SEC-039: other roles and other users' rows are not platform authority", async () => {
  assertFalse(await platformVerdict([grant("tenant_admin")]));
  assertFalse(await platformVerdict([grant("admin")]));
  assertFalse(
    await platformVerdict([{ ...grant("platform_admin"), user_id: "user-2" }]),
  );
  assertFalse(await platformVerdict([]));
});

// ---- INV-SEC-040: disabled profile / tenant rejected -----------------------

Deno.test("INV-SEC-040: verifyUser admits an active profile in an active tenant", async () => {
  await withWorld({ profile: ACTIVE, tenant: ACTIVE_TENANT }, async () => {
    assertEquals(await verifyUser(request()), {
      userId: "user-1",
      tenantId: "tenant-1",
    });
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

Deno.test("INV-SEC-040: verifyUser normalises padded and mixed-case statuses", async () => {
  for (
    const status of [
      " SUSPENDED ",
      "Locked",
      "LOCKED",
      " locked ",
      "\tDisabled\n",
      "Archived",
    ]
  ) {
    await withWorld(
      { profile: { tenant_id: "tenant-1", status }, tenant: ACTIVE_TENANT },
      async () => {
        const result = await verifyUser(request());
        assert("error" in result, `${JSON.stringify(status)} must be rejected`);
        assertEquals(result.status, 401);
      },
    );
  }
});

Deno.test("INV-SEC-040: verifyUser rejects an archived profile even with status active", async () => {
  await withWorld(
    {
      profile: { ...ACTIVE, archived_at: "2026-01-01T00:00:00Z" },
      tenant: ACTIVE_TENANT,
    },
    async () => {
      const result = await verifyUser(request());
      assert("error" in result);
      assertEquals(result.status, 401);
    },
  );
  await withWorld(
    { profile: { ...ACTIVE, archived_at: null }, tenant: ACTIVE_TENANT },
    async () => {
      assertEquals(await verifyUser(request()), {
        userId: "user-1",
        tenantId: "tenant-1",
      });
    },
  );
});

Deno.test("INV-SEC-040: verifyUser treats a null status as the active default but rejects other non-string statuses", async () => {
  await withWorld(
    { profile: { tenant_id: "tenant-1", status: null }, tenant: ACTIVE_TENANT },
    async () => {
      assertEquals(await verifyUser(request()), {
        userId: "user-1",
        tenantId: "tenant-1",
      });
    },
  );
  for (const status of [5, true, {}, ["active"]]) {
    await withWorld(
      { profile: { tenant_id: "tenant-1", status }, tenant: ACTIVE_TENANT },
      async () => {
        const result = await verifyUser(request());
        assert("error" in result, `${JSON.stringify(status)} must be rejected`);
        assertEquals(result.status, 401);
      },
    );
  }
});

Deno.test("INV-SEC-040: a malformed tenant_id (empty, blank, non-string) is refused 401, even with the platform grant", async () => {
  for (const tenant_id of ["", "   ", 7, {}, false]) {
    const profile = { tenant_id, status: "active" };
    for (const roles of [[], [grant("platform_admin")]]) {
      await withWorld({ profile, tenant: ACTIVE_TENANT, roles }, async () => {
        const result = await verifyUser(request());
        assert("error" in result, JSON.stringify(tenant_id));
        assertEquals(result.status, 401, JSON.stringify(tenant_id));
        assertEquals(result.error, "Account is not active");
      });
    }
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
  await withWorld({
    profile: tenantless,
    roles: [grant("platform_admin", { tenant_id: "tenant-1" })],
  }, async () => {
    const result = await verifyUser(request());
    assert("error" in result);
    assertEquals(result.status, 403);
  });
  await withWorld(
    { profile: tenantless, roles: [grant("super_admin")] },
    async () => {
      assertEquals(await verifyUser(request()), {
        userId: "user-1",
        tenantId: null,
      });
    },
  );
  await withWorld({ profile: tenantless, roleError: true }, async () => {
    const result = await verifyUser(request());
    assert("error" in result);
    assertEquals(result.status, 503);
  });
});

// ---- INV-SEC-041: per-caller rate limit ------------------------------------

type ReserveOptions = Parameters<typeof reserveRateLimitedAction>[0];

function dependencies(
  outcome: "allow" | "limit" | "busy" | "throw",
  calls: ReserveOptions[],
) {
  const reserveAction = ((options: ReserveOptions) => {
    calls.push(options);
    if (outcome === "throw") return Promise.reject(new Error("counter down"));
    return Promise.resolve(
      outcome === "allow"
        ? { allowed: true, value: true }
        : { allowed: false, reason: outcome },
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

function originRequest(): Request {
  return new Request("https://edge.test/fn", {
    method: "POST",
    headers: { origin: "http://localhost:8080" },
  });
}

async function assertJsonBody(
  response: Response,
  expected: Record<string, unknown>,
) {
  assertEquals(await response.json(), expected);
  assertEquals(response.headers.get("Content-Type"), "application/json");
  assertEquals(
    response.headers.get("Access-Control-Allow-Origin"),
    "http://localhost:8080",
  );
}

interface Refusal {
  status: number;
  error: string;
}

/** Exact status, JSON body, Content-Type and CORS origin of a refusal. */
async function assertRefusal(response: Response, refusal: Refusal) {
  assertEquals(response.status, refusal.status);
  await assertJsonBody(response, { error: refusal.error });
}

Deno.test("INV-SEC-041: a busy counter answers 429 with Retry-After and the exact body", async () => {
  const response = await connectionTestRateLimitResponse(
    originRequest(),
    "test-email-connection",
    "user-1",
    dependencies("busy", []),
  );
  assert(response);
  assertEquals(response.status, 429);
  assertEquals(
    response.headers.get("Retry-After"),
    String(CONNECTION_TEST_WINDOW_MS / 1000),
  );
  await assertJsonBody(response, { error: "Too many requests" });
});

Deno.test("INV-SEC-041: the 429 body, Content-Type and CORS headers are exact", async () => {
  const response = await connectionTestRateLimitResponse(
    originRequest(),
    "test-email-connection",
    "user-1",
    dependencies("limit", []),
  );
  assert(response);
  assertEquals(response.status, 429);
  await assertJsonBody(response, { error: "Too many requests" });
});

Deno.test("INV-SEC-041: a counter outage fails closed with 503", async () => {
  const response = await connectionTestRateLimitResponse(
    originRequest(),
    "test-email-connection",
    "user-1",
    dependencies("throw", []),
  );
  assert(response);
  assertEquals(response.status, 503);
  assertFalse(response.headers.has("Retry-After"));
  await assertJsonBody(response, { error: "Rate limit unavailable" });
});

// ---- INV-SEC-041: real handlers are rate-limited, per user and function ----

const PROVIDER_HOSTS = [
  "api.stripe.com",
  "safaricom.co.ke",
  "africastalking.com",
  "infobip.com",
  "twilio.com",
  "api.resend.com",
  "api.sendgrid.com",
  "graph.facebook.com",
];

interface HandlerCase {
  fn: string;
  handle: (
    req: Request,
    limiter?: ConnectionTestRateLimiter,
  ) => Promise<Response>;
  body: Record<string, unknown>;
  /** A body that makes the handler consult the caller's platform role. */
  lookupBody: Record<string, unknown>;
  /** The caller's platform grant, when the function needs one to proceed. */
  roles: RoleRow[];
}

const HANDLERS: HandlerCase[] = [
  {
    fn: "test-stripe-connection",
    handle: handleTestStripeConnection,
    body: {},
    lookupBody: {},
    roles: [grant("platform_admin")],
  },
  {
    fn: "test-mpesa-connection",
    handle: handleTestMpesaConnection,
    body: { consumer_key: "key", consumer_secret: "secret" },
    lookupBody: {},
    roles: [grant("admin", { tenant_id: "tenant-1" })],
  },
  {
    fn: "test-sms-connection",
    handle: handleTestSmsConnection,
    body: { api_key: "key", username: "sandbox" },
    lookupBody: {},
    roles: [grant("admin", { tenant_id: "tenant-1" })],
  },
  {
    fn: "test-email-connection",
    handle: handleTestEmailConnection,
    body: {},
    lookupBody: {},
    roles: [grant("platform_admin")],
  },
  {
    fn: "test-whatsapp-connection",
    handle: handleTestWhatsappConnection,
    body: { access_token: "token", phone_number_id: "123" },
    lookupBody: { access_token: "token", phone_number_id: "123" },
    roles: [grant("platform_admin")],
  },
];

async function callHandler(
  testCase: HandlerCase,
  limiter: ConnectionTestRateLimiter | undefined,
  providerCalls: string[],
  overrides: Partial<World> = {},
  body: Record<string, unknown> = testCase.body,
  authorization: string | null = "Bearer valid-user",
): Promise<Response> {
  return await withWorld(
    {
      profile: ACTIVE,
      tenant: ACTIVE_TENANT,
      roles: testCase.roles,
      ...overrides,
    },
    async () => {
      const inner = globalThis.fetch;
      globalThis.fetch =
        ((input: Request | URL | string, init?: RequestInit) => {
          const url = typeof input === "string"
            ? input
            : input instanceof URL
            ? input.toString()
            : input.url;
          if (PROVIDER_HOSTS.some((host) => url.includes(host))) {
            providerCalls.push(url);
            return Promise.resolve(new Response("{}", { status: 500 }));
          }
          return inner(input, init);
        }) as typeof fetch;
      Deno.env.set("STRIPE_SECRET_KEY", "sk_test_stub");
      Deno.env.set("RESEND_API_KEY", "re_stub");
      try {
        return await testCase.handle(
          new Request("https://fn.local/test", {
            method: "POST",
            headers: {
              ...(authorization === null
                ? {}
                : { Authorization: authorization }),
              "Content-Type": "application/json",
              origin: "http://localhost:8080",
            },
            body: JSON.stringify(body),
          }),
          limiter,
        );
      } finally {
        Deno.env.delete("STRIPE_SECRET_KEY");
        Deno.env.delete("RESEND_API_KEY");
      }
    },
  );
}

for (const testCase of HANDLERS) {
  Deno.test(`INV-SEC-041: ${testCase.fn} charges the limiter with its own name and the authenticated user`, async () => {
    const calls: Array<[string, string]> = [];
    const limiter: ConnectionTestRateLimiter = (_req, fn, userId) => {
      calls.push([fn, userId]);
      return Promise.resolve(null);
    };
    await callHandler(testCase, limiter, []);
    assertEquals(calls, [[testCase.fn, "user-1"]]);
  });

  for (const status of [429, 503]) {
    Deno.test(`INV-SEC-041: ${testCase.fn} returns the limiter's ${status} and makes no provider call`, async () => {
      const providerCalls: string[] = [];
      const returned = new Response("{}", { status });
      const limiter: ConnectionTestRateLimiter = () =>
        Promise.resolve(returned);
      const response = await callHandler(testCase, limiter, providerCalls);
      assert(response === returned, "the limiter's response is returned as is");
      assertEquals(response.status, status);
      assertEquals(providerCalls, []);
    });
  }

  Deno.test(`INV-SEC-041: ${testCase.fn} is not limited before authentication succeeds`, async () => {
    let charged = 0;
    const limiter: ConnectionTestRateLimiter = () => {
      charged++;
      return Promise.resolve(null);
    };
    const response = await withWorld({}, () =>
      testCase.handle(
        new Request("https://fn.local/test", { method: "POST", body: "{}" }),
        limiter,
      ));
    assertEquals(response.status, 401);
    assertEquals(charged, 0);
  });
}

// Controls: with the limiter allowing, every handler does reach its provider,
// so the "makes no provider call" assertions above can fail.
for (const testCase of HANDLERS) {
  Deno.test(`INV-SEC-041: an allowed ${testCase.fn} call reaches the provider (the no-probe assertion can fail)`, async () => {
    const providerCalls: string[] = [];
    await callHandler(testCase, () => Promise.resolve(null), providerCalls);
    assert(providerCalls.length >= 1);
  });
}

// ---- INV-SEC-041: ordering against authentication and platform authz -------

const CALLER_CHARGED = "caller was charged";

for (const testCase of HANDLERS) {
  const lockedOrOutage: Array<[string, Partial<World>, Refusal]> = [
    ["a locked profile", { profile: { ...ACTIVE, status: "locked" } }, {
      status: 401,
      error: "Account is not active",
    }],
    ["a profile read outage", { profileError: true }, {
      status: 503,
      error: "Unable to verify account status",
    }],
    ["a tenant read outage", { tenantError: true }, {
      status: 503,
      error: "Unable to verify tenant status",
    }],
    ["an inactive tenant", {
      tenant: { status: "suspended", is_active: true },
    }, { status: 401, error: "Organisation is not active" }],
  ];
  for (const [label, overrides, refusal] of lockedOrOutage) {
    Deno.test(`INV-SEC-041: ${testCase.fn} does not charge the limiter for ${label}`, async () => {
      let charged = 0;
      const limiter: ConnectionTestRateLimiter = () => {
        charged++;
        return Promise.resolve(null);
      };
      const providerCalls: string[] = [];
      const response = await callHandler(
        testCase,
        limiter,
        providerCalls,
        overrides,
      );
      await assertRefusal(response, refusal);
      assertEquals(charged, 0, CALLER_CHARGED);
      assertEquals(providerCalls, []);
    });
  }
}

// Every handler must spend the limiter before it reads the caller's platform
// role: an exhausted caller is stopped (429) without the user_roles read. The
// lookup body is kept for the platform-credential path of every handler.
const rolesReads = (seen: string[]) =>
  seen.filter((url) => url.includes("/rest/v1/user_roles"));

for (const testCase of HANDLERS) {
  Deno.test(`INV-SEC-041: ${testCase.fn} limits before the platform-admin lookup`, async () => {
    const seen: string[] = [];
    const limiter: ConnectionTestRateLimiter = (_req, _fn, _userId) => {
      // The role lookup must not have happened yet when the limiter runs.
      assertEquals(rolesReads(seen), []);
      return Promise.resolve(new Response("{}", { status: 429 }));
    };
    const response = await callHandler(
      testCase,
      limiter,
      [],
      { roles: [], seen },
      testCase.lookupBody,
    );
    assertEquals(response.status, 429);
    assertEquals(rolesReads(seen), []);
  });

  Deno.test(`INV-SEC-041: an allowed ${testCase.fn} call does read the platform role (the ordering assertion can fail)`, async () => {
    const seen: string[] = [];
    await callHandler(
      testCase,
      () => Promise.resolve(null),
      [],
      { seen },
      testCase.lookupBody,
    );
    assert(rolesReads(seen).length >= 1);
  });
}

// stripe and email decide platform authority unconditionally: a non-admin is
// still charged, then refused 403 without a provider call.
for (const testCase of [HANDLERS[0], HANDLERS[3]]) {
  Deno.test(`INV-SEC-041: ${testCase.fn} charges a non-admin caller, then refuses with 403`, async () => {
    let charged = 0;
    const limiter: ConnectionTestRateLimiter = () => {
      charged++;
      return Promise.resolve(null);
    };
    const providerCalls: string[] = [];
    const response = await callHandler(testCase, limiter, providerCalls, {
      roles: [],
    });
    await assertRefusal(response, { status: 403, error: "Forbidden" });
    assertEquals(charged, 1);
    assertEquals(providerCalls, []);
  });
}

// ---- INV-SEC-041: the default limiter is wired and parameterised -----------

Deno.test("INV-SEC-041: the limit is 10 calls per 15 minutes", () => {
  assertEquals(CONNECTION_TEST_LIMIT, 10);
  assertEquals(CONNECTION_TEST_WINDOW_MS, 900_000);
});

for (const testCase of HANDLERS) {
  Deno.test(`INV-SEC-041: ${testCase.fn} default limiter admits 10 calls per user and answers the 11th with 429`, async () => {
    const counters = new Map<string, Map<string, number>>();
    const providerCalls: string[] = [];
    for (let call = 1; call <= 10; call++) {
      const response = await callHandler(
        testCase,
        undefined,
        providerCalls,
        { counters },
      );
      assert(response.status !== 429, `call ${call} must be admitted`);
    }
    const limited = await callHandler(
      testCase,
      undefined,
      providerCalls,
      { counters },
    );
    assertEquals(limited.status, 429);
    assertEquals(
      limited.headers.get("Retry-After"),
      String(CONNECTION_TEST_WINDOW_MS / 1000),
    );
    await assertJsonBody(limited, { error: "Too many requests" });
    // Ten calls reached the provider; the 11th did not add another.
    const reached = providerCalls.length;
    assert(reached >= 10, "the admitted calls must have probed the provider");
    await callHandler(testCase, undefined, providerCalls, { counters });
    assertEquals(providerCalls.length, reached);
  });
}

// ---- Platform-role lookup outage is 503 in every handler -------------------

for (const testCase of HANDLERS) {
  Deno.test(`INV-SEC-039: ${testCase.fn} answers 503, not 500, when the platform-role lookup is unavailable`, async () => {
    const providerCalls: string[] = [];
    const response = await callHandler(
      testCase,
      () => Promise.resolve(null),
      providerCalls,
      { roleError: true },
      testCase.lookupBody,
    );
    assertEquals(response.status, 503);
    await assertJsonBody(response, { ...AUTHORIZATION_UNAVAILABLE_BODY });
    assertEquals(providerCalls, []);
  });
}

// ---- INV-SEC-039 / INV-SEC-040: WhatsApp tenant probe, behavioural ---------

const TENANT_PROBE_BODY = { access_token: "token", phone_number_id: "123" };
const whatsapp = HANDLERS[4];

const tenantProbe = (overrides: Partial<World>, providerCalls: string[]) =>
  callHandler(
    whatsapp,
    () => Promise.resolve(null),
    providerCalls,
    { roles: [], ...overrides },
    TENANT_PROBE_BODY,
  );

Deno.test("INV-SEC-039: a school-scoped admin row does not authorise the tenant WhatsApp probe", async () => {
  const providerCalls: string[] = [];
  const response = await tenantProbe({
    roles: [
      grant("admin", { tenant_id: "tenant-1", organization_id: "school-1" }),
    ],
  }, providerCalls);
  assertEquals(response.status, 403);
  assertEquals(providerCalls, []);
});

Deno.test("INV-SEC-039: a tenant-wide admin row authorises the tenant WhatsApp probe", async () => {
  const providerCalls: string[] = [];
  const response = await tenantProbe({
    roles: [grant("admin", { tenant_id: "tenant-1" })],
  }, providerCalls);
  assertEquals(response.status, 200);
  assertEquals(providerCalls.length, 1);
});

Deno.test("INV-SEC-040: a tenant WhatsApp probe read error answers 503, a verdict answers 403", async () => {
  for (
    const overrides of [
      { profileErrorFromRead: 1 },
      { tenantRoleReadError: true },
    ] as Partial<World>[]
  ) {
    const providerCalls: string[] = [];
    const response = await tenantProbe({
      roles: [grant("admin", { tenant_id: "tenant-1" })],
      ...overrides,
    }, providerCalls);
    assertEquals(response.status, 503, JSON.stringify(overrides));
    assertEquals(providerCalls, []);
  }
  const response = await tenantProbe({ roles: [] }, []);
  assertEquals(response.status, 403);
});

Deno.test("INV-SEC-040: the tenant WhatsApp probe reads the profile exactly once, through verifyUser", async () => {
  const seen: string[] = [];
  const response = await tenantProbe({
    roles: [grant("admin", { tenant_id: "tenant-1" })],
    seen,
  }, []);
  assertEquals(response.status, 200);
  assertEquals(
    seen.filter((url) => url.includes("/rest/v1/profiles")).length,
    1,
  );
  // The tenant-wide admin read uses the tenant id verifyUser already read.
  const roleRead = seen.find((url) =>
    url.includes("/rest/v1/user_roles") && url.includes("select=role")
  );
  assert(roleRead !== undefined);
  assertEquals(new URL(roleRead).searchParams.get("tenant_id"), "eq.tenant-1");
});

Deno.test("INV-SEC-040: the tenant WhatsApp probe refuses a disabled, archived or tenant-less profile before any probe", async () => {
  for (
    const [profile, status] of [
      [{ tenant_id: "tenant-1", status: "suspended" }, 401],
      [{ tenant_id: "tenant-1", status: "disabled" }, 401],
      [{ tenant_id: null, status: "active" }, 403],
      [
        { tenant_id: "tenant-1", status: "active", archived_at: "2026-01-01" },
        401,
      ],
    ] as Array<[Record<string, unknown>, number]>
  ) {
    const providerCalls: string[] = [];
    const response = await tenantProbe({
      roles: [grant("admin", { tenant_id: "tenant-1" })],
      profile,
    }, providerCalls);
    assertEquals(response.status, status, JSON.stringify(profile));
    assertEquals(providerCalls, []);
  }
});

Deno.test("INV-SEC-040: the tenant WhatsApp probe admits an active profile (the refusal assertions can fail)", async () => {
  const providerCalls: string[] = [];
  const response = await tenantProbe({
    roles: [grant("admin", { tenant_id: "tenant-1" })],
    profile: { tenant_id: "tenant-1", status: "active" },
  }, providerCalls);
  assertEquals(response.status, 200);
  assertEquals(providerCalls.length, 1);
});

Deno.test("INV-SEC-040: the WhatsApp probe's 503 is byte-identical to the platform-role outage 503", async () => {
  const probe = await tenantProbe({
    roles: [grant("admin", { tenant_id: "tenant-1" })],
    tenantRoleReadError: true,
  }, []);
  const lookup = await callHandler(
    whatsapp,
    () => Promise.resolve(null),
    [],
    { roleError: true },
    whatsapp.lookupBody,
  );
  assertEquals(probe.status, 503);
  assertEquals(lookup.status, 503);
  assertEquals(await probe.text(), await lookup.text());
  assertEquals(
    await authorizationUnavailableResponse(new Request("https://x.test"))
      .json(),
    { error: "Authorization check unavailable; please retry" },
  );
});

Deno.test("INV-SEC-040: platformRoleOutageResponse maps only a role-lookup outage", async () => {
  const req = new Request("https://x.test");
  const outage = platformRoleOutageResponse(
    new PlatformRoleLookupUnavailableError(),
    req,
  );
  assertEquals(outage?.status, 503);
  assertEquals(await outage?.json(), {
    error: "Authorization check unavailable; please retry",
  });
  assertEquals(platformRoleOutageResponse(new Error("stripe down"), req), null);
  assertEquals(platformRoleOutageResponse("boom", req), null);
});

// ---- INV-SEC-042: closed refusal grammar, pinned literally -----------------
//
// Every refusal is a member of CONNECTION_TEST_REFUSALS and is built by the one
// response constructor. The expectations below are literals, not table reads,
// so renaming a string, swapping two refusals or changing a status fails.

const REFUSAL = {
  missingAuthorization: { status: 401, error: "Missing authorization header" },
  invalidToken: { status: 401, error: "Invalid or expired token" },
  authenticationUnavailable: {
    status: 503,
    error: "Authentication service unavailable",
  },
  accountInactive: { status: 401, error: "Account is not active" },
  organisationInactive: { status: 401, error: "Organisation is not active" },
  accountStatusUnavailable: {
    status: 503,
    error: "Unable to verify account status",
  },
  tenantStatusUnavailable: {
    status: 503,
    error: "Unable to verify tenant status",
  },
  noTenant: { status: 403, error: "No tenant for user" },
  forbidden: { status: 403, error: "Forbidden" },
  authorizationUnavailable: {
    status: 503,
    error: "Authorization check unavailable; please retry",
  },
} satisfies Record<string, Refusal>;

Deno.test("INV-SEC-042: the refusal table is closed and literal", () => {
  assertEquals({ ...CONNECTION_TEST_REFUSALS }, REFUSAL);
});

interface AuthBranch {
  label: string;
  authorization: string | null;
  world: Partial<World>;
  refusal: Refusal;
}

const TENANTLESS = { tenant_id: null, status: "active" };

/** Every refusal verifyUser can return, one world per branch. */
const AUTH_BRANCHES: AuthBranch[] = [
  {
    label: "no Authorization header",
    authorization: null,
    world: {},
    refusal: REFUSAL.missingAuthorization,
  },
  {
    label: "the public anon key",
    authorization: `Bearer ${ANON_KEY}`,
    world: {},
    refusal: REFUSAL.invalidToken,
  },
  {
    label: "a token the auth server rejects",
    authorization: "Bearer valid-user",
    world: { authFails: true },
    refusal: REFUSAL.invalidToken,
  },
  {
    label: "an auth server outage (HTTP 500)",
    authorization: "Bearer valid-user",
    world: { authDown: true },
    refusal: REFUSAL.authenticationUnavailable,
  },
  {
    label: "an auth server network failure",
    authorization: "Bearer valid-user",
    world: { authThrows: true },
    refusal: REFUSAL.authenticationUnavailable,
  },
  {
    label: "a malformed (empty) tenant id",
    authorization: "Bearer valid-user",
    world: { profile: { tenant_id: "", status: "active" } },
    refusal: REFUSAL.accountInactive,
  },
  {
    label: "a profile read outage",
    authorization: "Bearer valid-user",
    world: { profileError: true },
    refusal: REFUSAL.accountStatusUnavailable,
  },
  {
    label: "a missing profile",
    authorization: "Bearer valid-user",
    world: { profile: null },
    refusal: REFUSAL.accountInactive,
  },
  {
    label: "an archived profile",
    authorization: "Bearer valid-user",
    world: { profile: { ...ACTIVE, archived_at: "2026-01-01T00:00:00Z" } },
    refusal: REFUSAL.accountInactive,
  },
  {
    label: "a locked profile",
    authorization: "Bearer valid-user",
    world: { profile: { ...ACTIVE, status: "locked" } },
    refusal: REFUSAL.accountInactive,
  },
  {
    label: "a suspended profile",
    authorization: "Bearer valid-user",
    world: { profile: { ...ACTIVE, status: "Suspended " } },
    refusal: REFUSAL.accountInactive,
  },
  {
    label: "a non-string profile status",
    authorization: "Bearer valid-user",
    world: { profile: { ...ACTIVE, status: 5 } },
    refusal: REFUSAL.accountInactive,
  },
  {
    label: "a tenant read outage",
    authorization: "Bearer valid-user",
    world: { tenantError: true },
    refusal: REFUSAL.tenantStatusUnavailable,
  },
  {
    label: "a suspended tenant",
    authorization: "Bearer valid-user",
    world: { tenant: { status: "suspended", is_active: true } },
    refusal: REFUSAL.organisationInactive,
  },
  {
    label: "a missing tenant row",
    authorization: "Bearer valid-user",
    world: { tenant: null },
    refusal: REFUSAL.organisationInactive,
  },
  {
    label: "a tenant-less profile without the platform grant",
    authorization: "Bearer valid-user",
    world: { profile: TENANTLESS, roles: [] },
    refusal: REFUSAL.noTenant,
  },
  {
    label: "a tenant-less profile with only a tenant-scoped platform row",
    authorization: "Bearer valid-user",
    world: {
      profile: TENANTLESS,
      roles: [grant("platform_admin", { tenant_id: "tenant-1" })],
    },
    refusal: REFUSAL.noTenant,
  },
  {
    label: "a tenant-less profile whose role lookup fails",
    authorization: "Bearer valid-user",
    world: { profile: TENANTLESS, roleError: true },
    refusal: REFUSAL.accountStatusUnavailable,
  },
];

Deno.test("INV-SEC-042: the branch list covers every table entry that verifyUser returns", () => {
  const covered = new Set(AUTH_BRANCHES.map((branch) => branch.refusal));
  const verifyUserRefusals = Object.values(REFUSAL).filter((refusal) =>
    refusal !== REFUSAL.forbidden &&
    refusal !== REFUSAL.authorizationUnavailable
  );
  for (const refusal of verifyUserRefusals) {
    assert(covered.has(refusal), `uncovered refusal ${refusal.error}`);
  }
});

for (const branch of AUTH_BRANCHES) {
  Deno.test(`INV-SEC-042: verifyUser returns exactly ${branch.refusal.status} "${branch.refusal.error}" for ${branch.label}`, async () => {
    const headers: Record<string, string> = branch.authorization === null
      ? {}
      : { Authorization: branch.authorization };
    await withWorld(
      { profile: ACTIVE, tenant: ACTIVE_TENANT, ...branch.world },
      async () => {
        assertEquals(
          await verifyUser(
            new Request("https://fn.local/test", { method: "POST", headers }),
          ),
          { ...branch.refusal },
        );
      },
    );
  });

  for (const testCase of HANDLERS) {
    Deno.test(`INV-SEC-042: ${testCase.fn} answers ${branch.label} with exactly ${branch.refusal.status} "${branch.refusal.error}"`, async () => {
      let charged = 0;
      const providerCalls: string[] = [];
      const response = await callHandler(
        testCase,
        () => {
          charged++;
          return Promise.resolve(null);
        },
        providerCalls,
        branch.world,
        testCase.lookupBody,
        branch.authorization,
      );
      await assertRefusal(response, branch.refusal);
      assertEquals(charged, 0);
      assertEquals(providerCalls, []);
    });
  }
}

// ---- INV-SEC-042: handler authorization gates and catch paths --------------

for (const testCase of [HANDLERS[0], HANDLERS[3]]) {
  Deno.test(`INV-SEC-042: ${testCase.fn} refuses a non-admin with exactly 403 "Forbidden"`, async () => {
    const response = await callHandler(
      testCase,
      () => Promise.resolve(null),
      [],
      { roles: [] },
    );
    await assertRefusal(response, REFUSAL.forbidden);
  });
}

Deno.test('INV-SEC-042: test-whatsapp-connection refuses with exactly 403 "Forbidden" on all three gates', async () => {
  // 1. A body-less request would use the platform credential; no platform grant.
  await assertRefusal(
    await callHandler(
      whatsapp,
      () => Promise.resolve(null),
      [],
      { roles: [] },
      {},
    ),
    REFUSAL.forbidden,
  );
  // 2. Submitted credentials, only a school-scoped admin row.
  await assertRefusal(
    await tenantProbe({
      roles: [
        grant("admin", { tenant_id: "tenant-1", organization_id: "school-1" }),
      ],
    }, []),
    REFUSAL.forbidden,
  );
  // 3. Submitted credentials, no tenant-wide admin row.
  await assertRefusal(
    await tenantProbe({ roles: [] }, []),
    REFUSAL.forbidden,
  );
});

Deno.test("INV-SEC-042: test-whatsapp-connection answers partial credentials with exactly 400", async () => {
  const response = await callHandler(
    whatsapp,
    () => Promise.resolve(null),
    [],
    {},
    { access_token: "token" },
  );
  await assertRefusal(response, {
    status: 400,
    error: "Both WhatsApp credentials are required",
  });
});

for (const testCase of HANDLERS) {
  Deno.test(`INV-SEC-042: ${testCase.fn} role-lookup outage body, Content-Type and CORS are exact`, async () => {
    const response = await callHandler(
      testCase,
      () => Promise.resolve(null),
      [],
      { roleError: true },
      testCase.lookupBody,
    );
    assertEquals(response.status, 503);
    await assertJsonBody(response, { ...AUTHORIZATION_UNAVAILABLE_BODY });
  });
}

Deno.test("INV-SEC-042: the WhatsApp tenant probe's read outages answer the exact 503 body", async () => {
  for (
    const overrides of [
      { tenantRoleReadError: true },
    ] as Partial<World>[]
  ) {
    const response = await tenantProbe({
      roles: [grant("admin", { tenant_id: "tenant-1" })],
      ...overrides,
    }, []);
    assertEquals(response.status, 503);
    await assertJsonBody(response, { ...AUTHORIZATION_UNAVAILABLE_BODY });
  }
});

const CATCH_RESPONSES: Array<[HandlerCase, number, Record<string, unknown>]> = [
  [HANDLERS[0], 500, { success: false, error: "Connection test failed" }],
  [HANDLERS[1], 500, { success: false, error: "Connection test failed" }],
  [HANDLERS[2], 500, { success: false, error: "Connection test failed" }],
  [HANDLERS[3], 500, { success: false, error: "Connection test failed" }],
  [HANDLERS[4], 500, { success: false, error: "Connection test failed" }],
];

for (const [testCase, status, expected] of CATCH_RESPONSES) {
  Deno.test(`INV-SEC-042: ${testCase.fn} answers an unexpected failure with the exact ${status} body`, async () => {
    const limiter: ConnectionTestRateLimiter = () =>
      Promise.reject(new Error("boom"));
    const response = await callHandler(testCase, limiter, []);
    assertEquals(response.status, status);
    await assertJsonBody(response, expected);
  });
}

// ---- INV-SEC-042: no response is constructed outside the one site ----------

/** Source with line and block comments removed, so a comment cannot satisfy a check. */
async function codeOf(relative: string): Promise<string> {
  const source = await Deno.readTextFile(new URL(relative, import.meta.url));
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

for (const fn of HANDLERS.map((testCase) => testCase.fn)) {
  Deno.test(`INV-SEC-042: ${fn} constructs no Response beyond the OPTIONS preflight`, async () => {
    const code = await codeOf(`../${fn}/index.ts`);
    const constructed = code.match(/new Response\(/g) ?? [];
    assertEquals(constructed.length, 1);
    assert(
      code.includes('new Response("ok"'),
      "the sole Response is the preflight",
    );
    assert(code.includes("authRefusalResponse(req, auth)"));
  });
}

for (
  const shared of [
    "./connection-test-rate-limit.ts",
    "./platform-role-outage.ts",
    "./test-connection-auth.ts",
  ]
) {
  Deno.test(`INV-SEC-042: ${shared} constructs no Response`, async () => {
    assertFalse(/new Response\(/.test(await codeOf(shared)));
  });
}

Deno.test("INV-SEC-042: verifyUser holds no literal refusal text or status", async () => {
  const code = await codeOf("./test-connection-auth.ts");
  assertFalse(/error:\s*["'`]/.test(code), "refusal text lives in the table");
  assertFalse(/status:\s*(401|403|429|503)\b/.test(code));
});

// ---- INV-SEC-039: a user holding both a null-scope and a scoped platform row

Deno.test("INV-SEC-039: a null-scope platform row confers platform authority even beside scoped platform rows", async () => {
  assert(
    await platformVerdict([
      grant("platform_admin", { tenant_id: "tenant-1" }),
      grant("super_admin", { organization_id: "school-1" }),
      grant("platform_admin"),
    ]),
  );
  assertFalse(
    await platformVerdict([
      grant("platform_admin", { tenant_id: "tenant-1" }),
      grant("super_admin", { organization_id: "school-1" }),
    ]),
  );
});

Deno.test("INV-SEC-039: a null/null row with a non-platform role admits nothing, beside a scoped platform row (R-EAS-2, per row)", async () => {
  assertFalse(
    await platformVerdict([
      grant("admin"),
      grant("platform_admin", { tenant_id: "tenant-1" }),
    ]),
  );
  assertFalse(
    await platformVerdict([
      grant("teacher"),
      grant("super_admin", { organization_id: "school-1" }),
    ]),
  );
});

// ---- INV-SEC-043: caller-supplied credentials need a tenant/platform admin --
//
// The tenant gate reads the caller's rows together: capability and scope come
// from the SAME row, and another row never adds or removes authority.

const mayProbe = (roles: RoleRow[], tenantId = "tenant-1") =>
  withWorld(
    { roles },
    () => maySubmitProbeCredentials({ userId: "user-1", tenantId }),
  );

Deno.test("INV-SEC-043: a school-scoped admin row beside a tenant-wide non-admin row is refused", async () => {
  assertFalse(
    await mayProbe([
      grant("admin", { tenant_id: "tenant-1", organization_id: "school-1" }),
      grant("teacher", { tenant_id: "tenant-1" }),
    ]),
  );
});

Deno.test("INV-SEC-043: a school-scoped admin row beside a tenant-wide admin row is admitted", async () => {
  assert(
    await mayProbe([
      grant("admin", { tenant_id: "tenant-1", organization_id: "school-1" }),
      grant("school_admin", { tenant_id: "tenant-1" }),
    ]),
  );
});

Deno.test("INV-SEC-043: a tenant-wide admin row for a different tenant is refused", async () => {
  assertFalse(
    await mayProbe([
      grant("admin", { tenant_id: "tenant-2" }),
      grant("teacher", { tenant_id: "tenant-1" }),
    ]),
  );
});

Deno.test("INV-SEC-043: a tenant-wide admin row for the caller's tenant beside another tenant's non-admin row is admitted", async () => {
  assert(
    await mayProbe([
      grant("teacher", { tenant_id: "tenant-2" }),
      grant("principal", { tenant_id: "tenant-1" }),
    ]),
  );
});

const TENANT_ADMIN_ROLES_FOR_EAS = [grant("admin", { tenant_id: "tenant-1" })];

const SUBMITTING = HANDLERS.filter((testCase) =>
  ["test-mpesa-connection", "test-sms-connection", "test-whatsapp-connection"]
    .includes(testCase.fn)
);

for (const testCase of SUBMITTING) {
  Deno.test(`INV-SEC-043: ${testCase.fn} refuses submitted credentials from a member with no admin role`, async () => {
    for (const roles of [[], [grant("teacher", { tenant_id: "tenant-1" })]]) {
      const providerCalls: string[] = [];
      const response = await callHandler(
        testCase,
        () => Promise.resolve(null),
        providerCalls,
        { roles },
      );
      await assertRefusal(response, REFUSAL.forbidden);
      assertEquals(providerCalls, []);
    }
  });

  Deno.test(`INV-SEC-043: ${testCase.fn} refuses submitted credentials from a school-scoped admin row`, async () => {
    const providerCalls: string[] = [];
    const response = await callHandler(
      testCase,
      () => Promise.resolve(null),
      providerCalls,
      {
        roles: [
          grant("admin", {
            tenant_id: "tenant-1",
            organization_id: "school-1",
          }),
        ],
      },
    );
    await assertRefusal(response, REFUSAL.forbidden);
    assertEquals(providerCalls, []);
  });

  Deno.test(`INV-SEC-043: ${testCase.fn} admits submitted credentials from a tenant-wide admin and from a platform admin`, async () => {
    for (
      const roles of [
        [grant("principal", { tenant_id: "tenant-1" })],
        [grant("school_admin", { tenant_id: "tenant-1" })],
        [grant("platform_admin")],
      ]
    ) {
      const providerCalls: string[] = [];
      const response = await callHandler(
        testCase,
        () => Promise.resolve(null),
        providerCalls,
        { roles },
      );
      assertEquals(response.status, 200, JSON.stringify(roles));
      assertEquals(providerCalls.length >= 1, true);
    }
  });

  Deno.test(`INV-SEC-043: ${testCase.fn} answers a tenant-role read error with the 503 outage body`, async () => {
    const providerCalls: string[] = [];
    const response = await callHandler(
      testCase,
      () => Promise.resolve(null),
      providerCalls,
      { roles: [], tenantRoleReadError: true },
    );
    assertEquals(response.status, 503);
    await assertJsonBody(response, { ...AUTHORIZATION_UNAVAILABLE_BODY });
    assertEquals(providerCalls, []);
  });
}

// ---- INV-SEC-038 / INV-SEC-043: R-EAS-1, every handler, two roles ----------
//
// stripe and email accept no caller credentials: a tenant administrator (who
// is not a platform administrator) who sends a complete provider credential
// pair is still refused 403 with no provider call. Swapping either handler to
// the tenant-admin gate would admit this caller, so these cases fail then.
const OWN_CREDENTIALS = {
  consumer_key: "k",
  consumer_secret: "s",
  api_key: "k",
  access_token: "token",
  phone_number_id: "123",
  secret_key: "sk_test_caller",
  resend_api_key: "re_caller",
};

for (const testCase of [HANDLERS[0], HANDLERS[3]]) {
  Deno.test(`INV-SEC-038: ${testCase.fn} refuses a tenant admin who supplies their own credentials with 403 and no provider call`, async () => {
    for (
      const roles of [
        TENANT_ADMIN_ROLES_FOR_EAS,
        [grant("principal", { tenant_id: "tenant-1" })],
      ]
    ) {
      const providerCalls: string[] = [];
      const response = await callHandler(
        testCase,
        () => Promise.resolve(null),
        providerCalls,
        { roles },
        OWN_CREDENTIALS,
      );
      await assertRefusal(response, REFUSAL.forbidden);
      assertEquals(providerCalls, []);
    }
  });

  Deno.test(`INV-SEC-038: ${testCase.fn} still probes for a platform admin who sends the same body (the refusal can fail)`, async () => {
    const providerCalls: string[] = [];
    const response = await callHandler(
      testCase,
      () => Promise.resolve(null),
      providerCalls,
      { roles: [grant("platform_admin")] },
      OWN_CREDENTIALS,
    );
    assertEquals(response.status, 200);
    assert(providerCalls.length >= 1);
  });
}

// A caller who supplies nothing of their own and holds no platform role is
// refused 403 by mpesa (as by sms and whatsapp), not told `configured: false`.
for (const testCase of [HANDLERS[1], HANDLERS[2], HANDLERS[4]]) {
  Deno.test(`INV-SEC-038: ${testCase.fn} refuses a tenant admin who supplies no credentials with 403 and no provider call`, async () => {
    const providerCalls: string[] = [];
    Deno.env.set("MPESA_CONSUMER_KEY", "platform-key");
    Deno.env.set("MPESA_CONSUMER_SECRET", "platform-secret");
    try {
      const response = await callHandler(
        testCase,
        () => Promise.resolve(null),
        providerCalls,
        { roles: TENANT_ADMIN_ROLES_FOR_EAS },
        {},
      );
      await assertRefusal(response, REFUSAL.forbidden);
      assertEquals(providerCalls, []);
    } finally {
      Deno.env.delete("MPESA_CONSUMER_KEY");
      Deno.env.delete("MPESA_CONSUMER_SECRET");
    }
  });
}

// ---- INV-SEC-044: the WhatsApp probe percent-encodes phone_number_id ------

for (
  const phoneNumberId of [
    "..",
    ".",
    "1/../me?fields=x#y&z",
    "12 34",
    "%2e%2e",
    "12a",
  ]
) {
  Deno.test(
    `INV-SEC-044: test-whatsapp-connection refuses non-numeric phone_number_id ${
      JSON.stringify(phoneNumberId)
    } with 400 and no provider call`,
    async () => {
      for (
        const roles of [[grant("platform_admin")], TENANT_ADMIN_ROLES]
      ) {
        const providerCalls: string[] = [];
        const response = await callHandler(
          whatsapp,
          () => Promise.resolve(null),
          providerCalls,
          { roles },
          { access_token: "token", phone_number_id: phoneNumberId },
        );
        assertEquals(response.status, 400);
        assertEquals(providerCalls, []);
      }
    },
  );
}

Deno.test("INV-SEC-044: test-whatsapp-connection probes a numeric phone_number_id at an unmodified Graph path", async () => {
  const providerCalls: string[] = [];
  const response = await callHandler(
    whatsapp,
    () => Promise.resolve(null),
    providerCalls,
    { roles: [grant("platform_admin")] },
    { access_token: "token", phone_number_id: "1234567890" },
  );
  assertEquals(response.status, 200);
  assertEquals(providerCalls, ["https://graph.facebook.com/v17.0/1234567890"]);
});

// ---- INV-SEC-044: test-sms-connection credential shape --------------------

const sms = HANDLERS[2];
const TWILIO_SID = "AC" + "0123456789abcdef".repeat(2);
const TENANT_ADMIN_ROLES = [grant("admin", { tenant_id: "tenant-1" })];

for (
  const [label, body] of [
    ["a lone account_sid", { account_sid: "AC1" }],
    ["a lone auth_token", { auth_token: "tok" }],
    ["a username without api_key", { username: "someone" }],
    ["a username with a lone auth_token", { username: "u", auth_token: "t" }],
    ["a non-string api_key", { api_key: { nested: true } }],
    ["a numeric auth_token", { account_sid: "AC1", auth_token: 5 }],
    ["a null account_sid beside an api_key", {
      api_key: "k",
      account_sid: null,
    }],
    ["null api_key and auth_token", { api_key: null, auth_token: null }],
    [
      "an account_sid that is not a Twilio SID",
      { account_sid: "..", auth_token: "t" },
    ],
    [
      "both Africa's Talking and Twilio credentials",
      { api_key: "k", account_sid: TWILIO_SID, auth_token: "t" },
    ],
  ] as Array<[string, Record<string, unknown>]>
) {
  for (
    const [who, roles] of [
      ["a tenant admin", TENANT_ADMIN_ROLES],
      ["a platform admin", [grant("platform_admin")]],
    ] as Array<[string, RoleRow[]]>
  ) {
    Deno.test(`INV-SEC-044: test-sms-connection answers ${label} from ${who} with 400 and no provider call`, async () => {
      Deno.env.set("AFRICASTALKING_API_KEY", "platform-at-key");
      try {
        const providerCalls: string[] = [];
        const response = await callHandler(
          sms,
          () => Promise.resolve(null),
          providerCalls,
          { roles },
          body,
        );
        assertEquals(response.status, 400);
        assertEquals(providerCalls, []);
      } finally {
        Deno.env.delete("AFRICASTALKING_API_KEY");
      }
    });
  }
}

Deno.test("INV-SEC-044: test-sms-connection never mixes a submitted credential with the platform key", async () => {
  Deno.env.set("AFRICASTALKING_API_KEY", "platform-at-key");
  Deno.env.set("AFRICASTALKING_USERNAME", "platform-user");
  try {
    const headers: Array<string | null> = [];
    const urls: string[] = [];
    const response = await withWorld(
      { profile: ACTIVE, tenant: ACTIVE_TENANT, roles: TENANT_ADMIN_ROLES },
      async () => {
        const inner = globalThis.fetch;
        globalThis.fetch =
          ((input: Request | URL | string, init?: RequestInit) => {
            const url = typeof input === "string"
              ? input
              : input instanceof URL
              ? input.toString()
              : input.url;
            if (url.includes("africastalking.com")) {
              urls.push(url);
              headers.push(new Headers(init?.headers).get("apiKey"));
              return Promise.resolve(new Response("{}", { status: 200 }));
            }
            return inner(input, init);
          }) as typeof fetch;
        return await handleTestSmsConnection(
          new Request("https://fn.local/test", {
            method: "POST",
            headers: { Authorization: "Bearer valid-user" },
            body: JSON.stringify({ api_key: "tenant-key" }),
          }),
          () => Promise.resolve(null),
        );
      },
    );
    assertEquals(response.status, 200);
    assertEquals(headers, ["tenant-key"]);
    // The platform username is not combined with the tenant's key either.
    assertEquals(urls, [
      "https://api.africastalking.com/version1/user?username=sandbox",
    ]);
  } finally {
    Deno.env.delete("AFRICASTALKING_API_KEY");
    Deno.env.delete("AFRICASTALKING_USERNAME");
  }
});
