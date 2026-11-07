// Edge handler tests: authz denial, validation, provider errors, write { error } checks (supabase/AGENTS.md).
// INV-SEC-038 (platform-admin gate on platform credentials, no provider detail, no wildcard CORS).
// Behavioural tests for test-mpesa-connection (previously untested).
//
// The REAL entrypoint and the REAL _shared/test-connection-auth.ts run against a
// stubbed network:
//   authz denial   - no header / anon key / bad token -> 401; a non-admin who
//                    supplies no credentials must never fall back to the
//                    platform's MPESA_* secrets; role-lookup outage -> 503; a tenant member who is not a
//                    tenant/platform admin may not probe credentials they supply
//   validation     - a half-supplied credential pair is a 400 for every caller
//                    (never completed from the platform secret); an
//                    unparseable body is treated as empty, not a crash
//   provider errors- Safaricom rejecting is reported without reflecting its
//                    text; a throwing fetch is a generic 200 success:false
//   writes         - the function issues no Supabase write, so there is no
//                    `{ error }` to check; a test pins that
//
// Run:
//   bash scripts/test-edge-functions.sh \
//     supabase/functions/test-mpesa-connection/handler_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  ANON_KEY,
  assertPlatformAdminLookup,
  configureSupabaseEnv,
  request,
  startScenario,
  USER_TOKEN,
} from "../_shared/testing/connection-test-harness.ts";
import { json } from "../_shared/testing/supabase-fetch-stub.ts";
import { handleTestMpesaConnection } from "./index.ts";

configureSupabaseEnv();
// The exported handler is invoked directly (not through a wrapper object) so the
// behavioural-proof gate can trace its response. The rate limiter admits every
// call; the limiter itself is proven in connection-test-guards_test.ts (INV-SEC-041).
const callHandler = (req: Request): Promise<Response> =>
  handleTestMpesaConnection(req, () => Promise.resolve(null));

const CANONICAL = "https://bright-path-ten.vercel.app";
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
// USER is an ordinary tenant administrator (no platform role); MEMBER is an
// active tenant member with no admin role at all (INV-SEC-043).
const USER = {
  user: { id: "user-1" },
  roleCount: 0,
  tenantRoles: ["admin"],
};
const MEMBER = { user: { id: "member-1" }, roleCount: 0, tenantRoles: [] };
const ADMIN = { user: { id: "admin-1" }, roleCount: 1 };
const SAFARICOM_OK = () => json({ access_token: "t", expires_in: "3599" });

function platformCreds(on: boolean) {
  for (
    const [name, value] of [
      ["MPESA_CONSUMER_KEY", "platform-key"],
      ["MPESA_CONSUMER_SECRET", "platform-secret"],
    ]
  ) {
    if (on) Deno.env.set(name, value);
    else Deno.env.delete(name);
  }
}

Deno.test("OPTIONS answers with allowlisted CORS and touches nothing", async () => {
  const scenario = startScenario({});
  try {
    const response = await callHandler(
      request({ origin: "https://evil.example" }, undefined, "OPTIONS"),
    );
    assertEquals(response.status, 200);
    assertEquals(
      response.headers.get("Access-Control-Allow-Origin"),
      CANONICAL,
    );
    await response.body?.cancel();
    assertEquals(scenario.requests.length, 0);
  } finally {
    scenario.restore();
  }
});

Deno.test("no Authorization header -> 401 and no outbound request", async () => {
  platformCreds(true);
  const scenario = startScenario({});
  try {
    const response = await callHandler(request({}, {
      consumer_key: "k",
      consumer_secret: "s",
    }));
    assertEquals(response.status, 401);
    assertEquals(
      (await response.json()).error,
      "Missing authorization header",
    );
    assertEquals(scenario.requests.length, 0);
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

Deno.test("the public anon key is rejected before any Auth call", async () => {
  platformCreds(true);
  const scenario = startScenario({ ...ADMIN });
  try {
    const response = await callHandler(request(bearer(ANON_KEY), {
      consumer_key: "k",
      consumer_secret: "s",
    }));
    assertEquals(response.status, 401);
    assertEquals((await response.json()).error, "Invalid or expired token");
    assertEquals(scenario.requests.length, 0);
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

Deno.test("an invalid token -> 401 and no Safaricom request", async () => {
  platformCreds(true);
  const scenario = startScenario({ user: null });
  try {
    const response = await callHandler(request(bearer("garbage"), {
      consumer_key: "k",
      consumer_secret: "s",
    }));
    assertEquals(response.status, 401);
    assertEquals((await response.json()).error, "Invalid or expired token");
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

Deno.test("INV-SEC-038: a non-admin without body credentials is refused 403 and never gets the platform secrets", async () => {
  platformCreds(true);
  const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {}));
    assertEquals(response.status, 403);
    assertEquals(await response.json(), { error: "Forbidden" });
    assertEquals(scenario.providerRequests().length, 0);
    assertPlatformAdminLookup(scenario.requests, "user-1");
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

for (
  const [label, partial] of [
    ["only a key", { consumer_key: "only-a-key" }],
    ["only a secret", { consumer_secret: "only-a-secret" }],
  ] as const
) {
  for (
    const [who, setup] of [["non-admin", USER], [
      "platform_admin",
      ADMIN,
    ]] as const
  ) {
    Deno.test(`${who} supplying ${label} -> 400 and no Safaricom request`, async () => {
      platformCreds(true);
      const scenario = startScenario({ ...setup, provider: SAFARICOM_OK });
      try {
        const response = await callHandler(
          request(bearer(USER_TOKEN), partial),
        );
        assertEquals(response.status, 400);
        assertEquals(
          (await response.json()).error,
          "consumer_key and consumer_secret must be supplied together",
        );
        assertEquals(
          scenario.providerRequests().length,
          0,
          "a mixed key/secret pair must never reach Safaricom",
        );
        assertEquals(
          rolesLookups(scenario.requests),
          0,
          "a half-supplied pair is refused before any role lookup",
        );
      } finally {
        scenario.restore();
        platformCreds(false);
      }
    });
  }
}

Deno.test("an unparseable body is treated as empty, not a crash", async () => {
  platformCreds(false);
  const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(
      request(bearer(USER_TOKEN), "{not json"),
    );
    assertEquals(response.status, 200);
    assertEquals((await response.json()).configured, false);
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

Deno.test("INV-SEC-039: a role-lookup outage is a 503 and never reaches Safaricom", async () => {
  platformCreds(true);
  const scenario = startScenario({
    user: { id: "admin-1" },
    roleCount: "error",
    provider: SAFARICOM_OK,
  });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {}));
    assertEquals(response.status, 503);
    assertEquals(
      (await response.json()).error,
      "Authorization check unavailable; please retry",
    );
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

Deno.test("a non-admin's own body credentials are probed, not the platform's", async () => {
  platformCreds(true);
  const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "tenant-key",
      consumer_secret: "tenant-secret",
      environment: "sandbox",
    }));
    assertEquals(response.status, 200);
    const body = await response.json();
    assertEquals(body.success, true);
    assertEquals(body.environment, "sandbox");
    assertEquals(body.token_expires_in, "3599");
    assertEquals(body.message, "M-Pesa connection successful");
    const [probe] = scenario.providerRequests();
    assert(
      probe.url.startsWith("https://sandbox.safaricom.co.ke/oauth/v1/generate"),
    );
    assertEquals(
      probe.headers.get("Authorization"),
      `Basic ${btoa("tenant-key:tenant-secret")}`,
    );
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

Deno.test("a platform_admin may fall back to the platform credentials", async () => {
  platformCreds(true);
  const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(
      request(bearer(USER_TOKEN), { is_sandbox: true }),
    );
    assertEquals(response.status, 200);
    assertEquals((await response.json()).success, true);
    const [probe] = scenario.providerRequests();
    assert(probe.url.startsWith("https://sandbox.safaricom.co.ke/"));
    assertEquals(
      probe.headers.get("Authorization"),
      `Basic ${btoa("platform-key:platform-secret")}`,
    );
    assertPlatformAdminLookup(scenario.requests, "admin-1");
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

Deno.test("a bare request probes the SANDBOX host, never production", async () => {
  const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "k",
      consumer_secret: "s",
    }));
    assertEquals((await response.json()).environment, "sandbox");
    const probes = scenario.providerRequests();
    assertEquals(probes.length, 1);
    assert(probes[0].url.startsWith("https://sandbox.safaricom.co.ke/"));
  } finally {
    scenario.restore();
  }
});

Deno.test("the probe is a GET to the client_credentials token endpoint", async () => {
  const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
  try {
    await (await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "k",
      consumer_secret: "s",
      environment: "production",
    }))).body?.cancel();
    const [probe] = scenario.providerRequests();
    assertEquals(probe.method, "GET");
    assertEquals(
      probe.url,
      "https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
    );
  } finally {
    scenario.restore();
  }
});

Deno.test("Safaricom rejecting is reported without reflecting its text", async () => {
  const scenario = startScenario({
    ...USER,
    provider: () =>
      new Response("SECRET-DETAIL invalid credentials", { status: 400 }),
  });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "k",
      consumer_secret: "s",
      environment: "sandbox",
    }));
    assertEquals(response.status, 200);
    const text = await response.text();
    const body = JSON.parse(text);
    assertEquals(body.success, false);
    assertEquals(body.configured, true);
    assertEquals(body.error, "Connection test failed");
    assertEquals(body.message, "M-Pesa connection failed");
    assert(!text.includes("SECRET-DETAIL"));
  } finally {
    scenario.restore();
  }
});

Deno.test("a throwing provider fetch is a generic 200 success:false", async () => {
  const scenario = startScenario({
    ...USER,
    provider: () => {
      throw new Error("socket hang up SECRET-DETAIL");
    },
  });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "k",
      consumer_secret: "s",
    }));
    assertEquals(response.status, 200);
    const text = await response.text();
    assertEquals(JSON.parse(text).success, false);
    assertEquals(JSON.parse(text).error, "Connection test failed");
    assertEquals(JSON.parse(text).message, "M-Pesa connection failed");
    assert(!text.includes("SECRET-DETAIL"));
  } finally {
    scenario.restore();
  }
});

for (
  const [label, extra] of [
    ["non-Latin1 key", {
      consumer_key: "k\u00e9y\u20ac",
      consumer_secret: "s",
    }],
    ["non-Latin1 secret", { consumer_key: "k", consumer_secret: "s\u20ac" }],
    ["control-character key", {
      consumer_key: "k\u0001",
      consumer_secret: "s",
    }],
    ["interior-newline secret", { consumer_key: "k", consumer_secret: "s\nx" }],
  ] as const
) {
  for (
    const [who, setup] of [["non-admin", USER], [
      "platform_admin",
      ADMIN,
    ]] as const
  ) {
    Deno.test(`R-EAS-FINAL: ${who} with a ${label} -> 400, never a 500 or a probe`, async () => {
      platformCreds(true);
      const scenario = startScenario({ ...setup, provider: SAFARICOM_OK });
      try {
        const response = await callHandler(
          request(bearer(USER_TOKEN), extra),
        );
        assertEquals(response.status, 400);
        assertEquals(await response.json(), {
          success: false,
          error: "consumer_key and consumer_secret must be printable ASCII",
        });
        assertEquals(scenario.providerRequests().length, 0);
        assertEquals(rolesLookups(scenario.requests), 0);
      } finally {
        scenario.restore();
        platformCreds(false);
      }
    });
  }
}

Deno.test("no Supabase write is ever issued", async () => {
  const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
  try {
    await (await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "k",
      consumer_secret: "s",
    }))).body?.cancel();
    assertEquals(scenario.supabaseWrites().length, 0);
  } finally {
    scenario.restore();
  }
});

const SANDBOX_HOST = "https://sandbox.safaricom.co.ke/";
const PRODUCTION_HOST = "https://api.safaricom.co.ke/";

// Environment selection: body.environment wins over is_sandbox; production is
// reached only by environment:"production" or an explicit is_sandbox:false; a
// request naming neither probes the SANDBOX host. Anything else is a 400 (below).
for (
  const [label, extra, host, reported] of [
    [
      "explicit production",
      { environment: "production" },
      PRODUCTION_HOST,
      "production",
    ],
    ["is_sandbox:false", { is_sandbox: false }, PRODUCTION_HOST, "production"],
    ["is_sandbox:true", { is_sandbox: true }, SANDBOX_HOST, "sandbox"],
    [
      "environment production beats is_sandbox:true",
      { environment: "production", is_sandbox: true },
      PRODUCTION_HOST,
      "production",
    ],
    [
      "environment sandbox beats is_sandbox:false",
      { environment: "sandbox", is_sandbox: false },
      SANDBOX_HOST,
      "sandbox",
    ],
    ["no environment fields", {}, SANDBOX_HOST, "sandbox"],
    ["explicit sandbox", { environment: "sandbox" }, SANDBOX_HOST, "sandbox"],
  ] as const
) {
  Deno.test(`environment selection: ${label}`, async () => {
    const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN), {
        consumer_key: "k",
        consumer_secret: "s",
        ...extra,
      }));
      assertEquals(response.status, 200);
      assertEquals((await response.json()).environment, reported);
      const probes = scenario.providerRequests();
      assertEquals(probes.length, 1);
      assert(probes[0].url.startsWith(host), probes[0].url);
    } finally {
      scenario.restore();
    }
  });
}

for (
  const [label, raw] of [
    ["a JSON null body", "null"],
    ["a JSON array body", "[1,2]"],
    ["a JSON string body", JSON.stringify("text")],
  ] as const
) {
  Deno.test(`${label} is treated as empty (200 not configured), not a 500`, async () => {
    platformCreds(false);
    const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN), raw));
      assertEquals(response.status, 200);
      assertEquals((await response.json()).configured, false);
      assertEquals(scenario.providerRequests().length, 0);
    } finally {
      scenario.restore();
      platformCreds(false);
    }
  });
}

// INV-SEC-038: every response class answers the allowlisted origin, never *.
Deno.test("every response class answers the allowlisted origin", async () => {
  const origin = "https://attacker.example";
  const creds = { consumer_key: "k", consumer_secret: "s" };
  const hit = async (
    status: number,
    setup: () => { restore: () => void },
    headers: Record<string, string>,
    body: unknown,
  ) => {
    const scenario = setup();
    try {
      const response = await callHandler(
        request({ origin, ...headers }, body),
      );
      assertEquals(response.status, status);
      assertEquals(
        response.headers.get("Access-Control-Allow-Origin"),
        CANONICAL,
      );
      await response.body?.cancel();
    } finally {
      scenario.restore();
    }
  };
  const user = bearer(USER_TOKEN);
  await hit(401, () => startScenario({}), {}, creds);
  await hit(400, () => startScenario(USER), user, { consumer_key: "k" });
  await hit(
    503,
    () => startScenario({ user: { id: "a" }, roleCount: "error" }),
    user,
    {},
  );
  await hit(403, () => startScenario(USER), user, {});
  await hit(200, () => startScenario(ADMIN), user, {});
  await hit(
    200,
    () => startScenario({ ...USER, provider: SAFARICOM_OK }),
    user,
    creds,
  );
  await hit(
    200,
    () =>
      startScenario({
        ...USER,
        provider: () => new Response("no", { status: 400 }),
      }),
    user,
    creds,
  );
  await hit(
    200,
    () =>
      startScenario({
        ...USER,
        provider: () => {
          throw new Error("x");
        },
      }),
    user,
    creds,
  );
});

// An unrecognised environment or a non-boolean is_sandbox is a 400 for every
// caller, before any role lookup or Safaricom request ("false" as a string
// used to select the sandbox because any truthy value did).
for (
  const [label, extra] of [
    ["environment staging", { environment: "staging" }],
    ["environment Production (case)", { environment: "Production" }],
    ["environment empty string", { environment: "" }],
    ["environment number", { environment: 1 }],
    ["environment true", { environment: true }],
    ["is_sandbox string false", { is_sandbox: "false" }],
    ["is_sandbox 0", { is_sandbox: 0 }],
    ["is_sandbox 1", { is_sandbox: 1 }],
    ["environment null", { environment: null }],
    ["is_sandbox null", { is_sandbox: null }],
    ["environment and is_sandbox both null", {
      environment: null,
      is_sandbox: null,
    }],
  ] as const
) {
  for (
    const [who, setup] of [["non-admin", USER], [
      "platform_admin",
      ADMIN,
    ]] as const
  ) {
    Deno.test(`${who} with ${label} -> 400, no role lookup, no Safaricom request`, async () => {
      platformCreds(true);
      const scenario = startScenario({ ...setup, provider: SAFARICOM_OK });
      try {
        const response = await callHandler(
          request(bearer(USER_TOKEN), {
            consumer_key: "k",
            consumer_secret: "s",
            ...extra,
          }),
        );
        assertEquals(response.status, 400);
        const body = await response.json();
        assertEquals(body.success, false);
        assertEquals(
          body.error,
          'environment must be "production" or "sandbox" and is_sandbox a boolean',
        );
        assertEquals(scenario.providerRequests().length, 0);
        assertEquals(rolesLookups(scenario.requests), 0);
      } finally {
        scenario.restore();
        platformCreds(false);
      }
    });
  }
}

function rolesLookups(requests: Array<{ url: string }>): number {
  return requests.filter((r) => r.url.includes("/rest/v1/user_roles")).length;
}

Deno.test("INV-SEC-043: a caller supplying their own credentials is authorised before any Safaricom request", async () => {
  platformCreds(true);
  // A broken platform-role lookup is consulted first and is a 503 outage.
  const scenario = startScenario({
    user: { id: "user-1" },
    roleCount: "error",
    provider: SAFARICOM_OK,
  });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "tenant-key",
      consumer_secret: "tenant-secret",
    }));
    assertEquals(response.status, 503);
    assertEquals(scenario.providerRequests().length, 0);
    assertEquals(rolesLookups(scenario.requests) > 0, true);
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

Deno.test("INV-SEC-043: a tenant member without an admin role cannot probe credentials they supply", async () => {
  platformCreds(true);
  for (const roles of [[], ["teacher"], ["student"], ["parent"]]) {
    const scenario = startScenario({
      ...MEMBER,
      tenantRoles: roles,
      provider: SAFARICOM_OK,
    });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN), {
        consumer_key: "tenant-key",
        consumer_secret: "tenant-secret",
      }));
      assertEquals(response.status, 403, JSON.stringify(roles));
      assertEquals((await response.json()).error, "Forbidden");
      assertEquals(scenario.providerRequests().length, 0);
    } finally {
      scenario.restore();
    }
  }
  platformCreds(false);
});

Deno.test("INV-SEC-043: a tenant-role read error is a 503, never a probe or a 403", async () => {
  const scenario = startScenario({
    ...MEMBER,
    tenantRoles: "error",
    provider: SAFARICOM_OK,
  });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "tenant-key",
      consumer_secret: "tenant-secret",
    }));
    assertEquals(response.status, 503);
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
  }
});

Deno.test("INV-SEC-043: the tenant-admin read is bound to the caller's tenant-wide grant", async () => {
  const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "tenant-key",
      consumer_secret: "tenant-secret",
    }));
    assertEquals(response.status, 200);
    const [read] = scenario.requests.filter((r) =>
      r.url.includes("/rest/v1/user_roles") && r.method === "GET"
    );
    const params = new URL(read.url).searchParams;
    assertEquals(params.get("user_id"), "eq.user-1");
    assertEquals(params.get("tenant_id"), "eq.tenant-1");
    assertEquals(params.get("organization_id"), "is.null");
  } finally {
    scenario.restore();
  }
});

Deno.test("authentication (401) is decided before the half-pair 400 and environment 400", async () => {
  for (
    const body of [
      { consumer_key: "only-a-key" },
      { consumer_key: "k", consumer_secret: "s", environment: "staging" },
      { consumer_key: "k", consumer_secret: "s", environment: null },
      { consumer_key: "k", consumer_secret: "s", is_sandbox: null },
    ]
  ) {
    const scenario = startScenario({});
    try {
      const response = await callHandler(request({}, body));
      assertEquals(response.status, 401, JSON.stringify(body));
      await response.body?.cancel();
      assertEquals(scenario.requests.length, 0);
    } finally {
      scenario.restore();
    }
  }
  const invalid = startScenario({ user: null });
  try {
    const response = await callHandler(
      request(bearer("garbage"), { consumer_key: "only-a-key" }),
    );
    assertEquals(response.status, 401);
    await response.body?.cancel();
  } finally {
    invalid.restore();
  }
});

Deno.test("a non-OPTIONS response echoes an allowlisted non-canonical origin", async () => {
  for (
    const [status, setup, headers, body] of [
      [401, {}, {}, {}],
      [403, USER, bearer(USER_TOKEN), {}],
      [200, ADMIN, bearer(USER_TOKEN), {}],
      [400, USER, bearer(USER_TOKEN), { consumer_key: "k" }],
    ] as const
  ) {
    const scenario = startScenario(setup);
    try {
      const response = await callHandler(
        request({ origin: "http://localhost:8080", ...headers }, body),
      );
      assertEquals(response.status, status);
      assertEquals(
        response.headers.get("Access-Control-Allow-Origin"),
        "http://localhost:8080",
      );
      await response.body?.cancel();
    } finally {
      scenario.restore();
    }
  }
});

const BAD_ENV_ERROR =
  'environment must be "production" or "sandbox" and is_sandbox a boolean';

// A caller with no body credentials still gets the environment 400 before the
// role lookup (the loop above covers only callers that supply a pair).
// INV-SEC-038: an explicit null selector is PRESENT, hence invalid, even when
// the caller supplies no credentials and could otherwise reach the role lookup.
for (
  const [label, extra] of [
    ["environment null", { environment: null }],
    ["is_sandbox null", { is_sandbox: null }],
    ["both null", { environment: null, is_sandbox: null }],
  ] as const
) {
  Deno.test(`${label} without body credentials -> 400, no role lookup, no provider request`, async () => {
    platformCreds(true);
    const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
    try {
      const response = await callHandler(
        request(bearer(USER_TOKEN), extra),
      );
      assertEquals(response.status, 400);
      assertEquals((await response.json()).error, BAD_ENV_ERROR);
      assertEquals(rolesLookups(scenario.requests), 0);
      assertEquals(scenario.providerRequests().length, 0);
    } finally {
      scenario.restore();
      platformCreds(false);
    }
  });
}

Deno.test("an invalid environment without body credentials -> 400, no role lookup", async () => {
  platformCreds(true);
  const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(
      request(bearer(USER_TOKEN), { environment: "staging" }),
    );
    assertEquals(response.status, 400);
    assertEquals((await response.json()).error, BAD_ENV_ERROR);
    assertEquals(rolesLookups(scenario.requests), 0);
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

// Pinned ordering: the half-pair 400 is decided before the environment 400.
Deno.test("a half-pair body with an invalid environment reports the half-pair 400", async () => {
  const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(
      request(bearer(USER_TOKEN), {
        consumer_key: "only-a-key",
        environment: "staging",
      }),
    );
    assertEquals(response.status, 400);
    assertEquals(
      (await response.json()).error,
      "consumer_key and consumer_secret must be supplied together",
    );
    assertEquals(rolesLookups(scenario.requests), 0);
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
  }
});

Deno.test("a Safaricom 200 with a non-JSON body is a generic 200 success:false", async () => {
  const scenario = startScenario({
    ...USER,
    provider: () => new Response("<html>SECRET-DETAIL</html>", { status: 200 }),
  });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "k",
      consumer_secret: "s",
    }));
    assertEquals(response.status, 200);
    const text = await response.text();
    assertEquals(JSON.parse(text).success, false);
    assertEquals(JSON.parse(text).error, "Connection test failed");
    assert(!text.includes("SECRET-DETAIL"));
  } finally {
    scenario.restore();
  }
});

// consumer_key / consumer_secret must be strings: a truthy object used to be
// stringified into the Safaricom Basic credentials as "[object Object]".
for (
  const [label, extra] of [
    ["object key", { consumer_key: { a: 1 }, consumer_secret: "s" }],
    ["object secret", { consumer_key: "k", consumer_secret: { a: 1 } }],
    ["array key", { consumer_key: ["k"], consumer_secret: "s" }],
    ["number key", { consumer_key: 7, consumer_secret: "s" }],
    ["true secret", { consumer_key: "k", consumer_secret: true }],
    ["zero key", { consumer_key: 0, consumer_secret: "s" }],
    ["object key alone", { consumer_key: { a: 1 } }],
    ["null key with secret", { consumer_key: null, consumer_secret: "s" }],
    ["key with null secret", { consumer_key: "k", consumer_secret: null }],
    ["null key and null secret", { consumer_key: null, consumer_secret: null }],
    ["null key alone", { consumer_key: null }],
    ["null secret alone", { consumer_secret: null }],
  ] as const
) {
  for (
    const [who, setup] of [["non-admin", USER], [
      "platform_admin",
      ADMIN,
    ]] as const
  ) {
    Deno.test(`${who} with ${label} -> 400, no role lookup, no Safaricom request`, async () => {
      platformCreds(true);
      const scenario = startScenario({ ...setup, provider: SAFARICOM_OK });
      try {
        const response = await callHandler(
          request(bearer(USER_TOKEN), extra),
        );
        assertEquals(response.status, 400);
        assertEquals(
          (await response.json()).error,
          "consumer_key and consumer_secret must be strings",
        );
        assertEquals(scenario.providerRequests().length, 0);
        assertEquals(rolesLookups(scenario.requests), 0);
      } finally {
        scenario.restore();
        platformCreds(false);
      }
    });
  }
}

Deno.test("empty-string credentials are treated as not supplied", async () => {
  platformCreds(false);
  const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "",
      consumer_secret: "",
    }));
    assertEquals(response.status, 200);
    assertEquals((await response.json()).configured, false);
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

// Round-10: an invalid environment/is_sandbox is a 400 for EVERY caller, with
// or without body credentials, before any role lookup or provider request.
for (
  const [label, extra] of [
    ["environment staging", { environment: "staging" }],
    ["environment number", { environment: 5 }],
    ["string is_sandbox", { is_sandbox: "false" }],
    ["numeric is_sandbox", { is_sandbox: 1 }],
  ] as const
) {
  for (
    const [who, setup] of [["non-admin", USER], [
      "platform_admin",
      ADMIN,
    ]] as const
  ) {
    Deno.test(`${who} with ${label} and no credentials -> 400, no role lookup`, async () => {
      platformCreds(true);
      const scenario = startScenario({ ...setup, provider: SAFARICOM_OK });
      try {
        const response = await callHandler(
          request(bearer(USER_TOKEN), extra),
        );
        assertEquals(response.status, 400);
        assertEquals((await response.json()).error, BAD_ENV_ERROR);
        assertEquals(rolesLookups(scenario.requests), 0);
        assertEquals(scenario.providerRequests().length, 0);
      } finally {
        scenario.restore();
        platformCreds(false);
      }
    });
  }
}

// MPESA_ENVIRONMENT was removed from the function: it must be ignored, so a
// platform env value of "production" can never move a bare request off sandbox.
Deno.test("MPESA_ENVIRONMENT is ignored: a bare admin request probes the sandbox", async () => {
  platformCreds(true);
  Deno.env.set("MPESA_ENVIRONMENT", "production");
  const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {}));
    assertEquals(response.status, 200);
    assertEquals((await response.json()).environment, "sandbox");
    const [probe] = scenario.providerRequests();
    assert(probe.url.startsWith("https://sandbox.safaricom.co.ke/"));
    assertEquals(probe.method, "GET");
    assertPlatformAdminLookup(scenario.requests, "admin-1");
  } finally {
    scenario.restore();
    Deno.env.delete("MPESA_ENVIRONMENT");
    platformCreds(false);
  }
});

Deno.test("INV-SEC-039: a null role count (lookup outage) is a 503 through the handler, not a 403, a 500 or a probe", async () => {
  platformCreds(true);
  const scenario = startScenario({
    user: { id: "admin-1" },
    roleCount: "null",
    provider: SAFARICOM_OK,
  });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {}));
    assertEquals(response.status, 503);
    assertEquals(
      (await response.json()).error,
      "Authorization check unavailable; please retry",
    );
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

for (
  const [label, extra] of [
    ["key with empty secret", { consumer_key: "k", consumer_secret: "" }],
    ["empty key with secret", { consumer_key: "", consumer_secret: "s" }],
    ["key with blank secret", { consumer_key: "k", consumer_secret: "   " }],
  ] as const
) {
  Deno.test(`half-pair (${label}) -> 400 for admin too, never completed from the platform secret`, async () => {
    platformCreds(true);
    const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN), extra));
      assertEquals(response.status, 400);
      assertEquals(
        (await response.json()).error,
        "consumer_key and consumer_secret must be supplied together",
      );
      assertEquals(rolesLookups(scenario.requests), 0);
      assertEquals(scenario.providerRequests().length, 0);
    } finally {
      scenario.restore();
      platformCreds(false);
    }
  });
}

Deno.test("whitespace-only credentials are not supplied; a non-admin gets 403", async () => {
  platformCreds(true);
  const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: " ",
      consumer_secret: "\t ",
    }));
    assertEquals(response.status, 403);
    assertEquals(await response.json(), { error: "Forbidden" });
    assertEquals(scenario.providerRequests().length, 0);
    assertEquals(rolesLookups(scenario.requests), 1);
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

Deno.test("padded credentials are probed trimmed", async () => {
  const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: "  k1 ",
      consumer_secret: " s1\n",
    }));
    assertEquals(response.status, 200);
    const [probe] = scenario.providerRequests();
    assertEquals(probe.headers.get("Authorization"), `Basic ${btoa("k1:s1")}`);
  } finally {
    scenario.restore();
  }
});

Deno.test("R-EAS-FINAL: null credentials are a 400 for a platform admin, never the platform credentials", async () => {
  platformCreds(true);
  const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {
      consumer_key: null,
      consumer_secret: null,
    }));
    assertEquals(response.status, 400);
    assertEquals(
      (await response.json()).error,
      "consumer_key and consumer_secret must be strings",
    );
    assertEquals(scenario.providerRequests().length, 0);
    assertEquals(rolesLookups(scenario.requests), 0);
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

Deno.test("an admin with an empty body probes the sandbox with platform credentials", async () => {
  platformCreds(true);
  const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN), {}));
    assertEquals(response.status, 200);
    assertEquals((await response.json()).environment, "sandbox");
    const [probe] = scenario.providerRequests();
    assert(probe.url.startsWith("https://sandbox.safaricom.co.ke/"));
  } finally {
    scenario.restore();
    platformCreds(false);
  }
});

for (const status of [401, 500, 503]) {
  Deno.test(`Safaricom answering ${status} is a generic failure without provider text`, async () => {
    const scenario = startScenario({
      ...USER,
      provider: () => new Response("SECRET-DETAIL", { status }),
    });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN), {
        consumer_key: "k",
        consumer_secret: "s",
      }));
      assertEquals(response.status, 200);
      const text = await response.text();
      const body = JSON.parse(text);
      assertEquals(body.success, false);
      assertEquals(body.message, "M-Pesa connection failed");
      assertEquals(body.error, "Connection test failed");
      assert(!text.includes("SECRET-DETAIL"));
    } finally {
      scenario.restore();
    }
  });
}
