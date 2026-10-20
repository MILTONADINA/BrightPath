// Edge handler tests: authz denial, validation, provider errors, write { error } checks (supabase/AGENTS.md).
// INV-SEC-038 (platform-admin gate on platform credentials, no provider detail, no wildcard CORS).
// Behavioural tests for test-mpesa-connection (previously untested).
//
// The REAL entrypoint and the REAL _shared/test-connection-auth.ts run against a
// stubbed network:
//   authz denial   - no header / anon key / bad token -> 401; a non-admin who
//                    supplies no credentials must never fall back to the
//                    platform's MPESA_* secrets; role-lookup outage -> 500
//   validation     - a half-supplied credential pair is a 400 for every caller
//                    (never completed from the platform secret); an
//                    unparseable body is treated as empty, not a crash
//   provider errors- Safaricom rejecting is reported without reflecting its
//                    text; a throwing fetch is a 500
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
  loadEntrypoint,
  request,
  startScenario,
  USER_TOKEN,
} from "../_shared/testing/connection-test-harness.ts";
import { json } from "../_shared/testing/supabase-fetch-stub.ts";

configureSupabaseEnv();
const loaded = await loadEntrypoint(new URL("./index.ts", import.meta.url));

const CANONICAL = "https://bright-path-ten.vercel.app";
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const USER = { user: { id: "user-1" }, roleCount: 0 };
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
    const response = await loaded.handler(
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
    const response = await loaded.handler(request({}, {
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
    const response = await loaded.handler(request(bearer(ANON_KEY), {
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
    const response = await loaded.handler(request(bearer("garbage"), {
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

Deno.test("a non-admin without body credentials never gets the platform secrets", async () => {
  platformCreds(true);
  const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
  try {
    const response = await loaded.handler(request(bearer(USER_TOKEN), {}));
    assertEquals(response.status, 200);
    const body = await response.json();
    assertEquals(body.success, false);
    assertEquals(body.configured, false);
    assertEquals(body.message, "M-Pesa credentials not configured");
    assertEquals(body.environment, "simulation");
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
        const response = await loaded.handler(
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
      } finally {
        scenario.restore();
        platformCreds(false);
      }
    });
  }
}

Deno.test("an unparseable body is treated as empty, not a crash", async () => {
  platformCreds(true);
  const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
  try {
    const response = await loaded.handler(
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

Deno.test("a role-lookup outage is a 500 and never reaches Safaricom", async () => {
  platformCreds(true);
  const scenario = startScenario({
    user: { id: "admin-1" },
    roleCount: "error",
    provider: SAFARICOM_OK,
  });
  try {
    const response = await loaded.handler(request(bearer(USER_TOKEN), {}));
    assertEquals(response.status, 500);
    assertEquals((await response.json()).error, "Connection test failed");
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
    const response = await loaded.handler(request(bearer(USER_TOKEN), {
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
    const response = await loaded.handler(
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

Deno.test("environment defaults to the production host unless sandbox is requested", async () => {
  const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
  try {
    await (await loaded.handler(request(bearer(USER_TOKEN), {
      consumer_key: "k",
      consumer_secret: "s",
    }))).body?.cancel();
    assert(
      scenario.providerRequests()[0].url.startsWith(
        "https://api.safaricom.co.ke/",
      ),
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
    const response = await loaded.handler(request(bearer(USER_TOKEN), {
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

Deno.test("a throwing provider fetch is a generic 500", async () => {
  const scenario = startScenario({
    ...USER,
    provider: () => {
      throw new Error("socket hang up SECRET-DETAIL");
    },
  });
  try {
    const response = await loaded.handler(request(bearer(USER_TOKEN), {
      consumer_key: "k",
      consumer_secret: "s",
    }));
    assertEquals(response.status, 500);
    const text = await response.text();
    assertEquals(JSON.parse(text).error, "Connection test failed");
    assertEquals(JSON.parse(text).message, "Connection test failed");
    assert(!text.includes("SECRET-DETAIL"));
  } finally {
    scenario.restore();
  }
});

Deno.test("no Supabase write is ever issued", async () => {
  const scenario = startScenario({ ...ADMIN, provider: SAFARICOM_OK });
  try {
    await (await loaded.handler(request(bearer(USER_TOKEN), {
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

// Environment selection: body.environment wins over is_sandbox; the default is
// production; any value other than the exact string "production" (including an
// unknown one) probes the SANDBOX host, so a typo can never reach production.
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
    [
      "an unknown value (staging)",
      { environment: "staging" },
      SANDBOX_HOST,
      "staging",
    ],
  ] as const
) {
  Deno.test(`environment selection: ${label}`, async () => {
    const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
    try {
      const response = await loaded.handler(request(bearer(USER_TOKEN), {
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
    platformCreds(true);
    const scenario = startScenario({ ...USER, provider: SAFARICOM_OK });
    try {
      const response = await loaded.handler(request(bearer(USER_TOKEN), raw));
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
      const response = await loaded.handler(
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
    500,
    () => startScenario({ user: { id: "a" }, roleCount: "error" }),
    user,
    {},
  );
  await hit(200, () => startScenario(USER), user, {});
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
    500,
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
