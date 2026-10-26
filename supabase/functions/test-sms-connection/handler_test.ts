// Edge handler tests: authz denial, validation, provider errors, write { error } checks (supabase/AGENTS.md).
// INV-SEC-038 (platform-admin gate on platform credentials; a role-lookup outage is a 503).
// Behavioural tests for test-sms-connection: the REAL entrypoint and the REAL
// _shared/test-connection-auth.ts run against a stubbed network.
//
// Run:
//   bash scripts/test-edge-functions.sh \
//     supabase/functions/test-sms-connection/handler_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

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

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

Deno.test("no Authorization header -> 401 and no outbound request", async () => {
  const scenario = startScenario({});
  try {
    const response = await loaded.handler(request({}));
    assertEquals(response.status, 401);
    assertEquals(scenario.requests.length, 0);
  } finally {
    scenario.restore();
  }
});

Deno.test("the public anon key is rejected before any Auth call", async () => {
  const scenario = startScenario({ user: { id: "anon" }, roleCount: 1 });
  try {
    const response = await loaded.handler(request(bearer(ANON_KEY)));
    assertEquals(response.status, 401);
    assertEquals(scenario.requests.length, 0);
  } finally {
    scenario.restore();
  }
});

Deno.test("a non-admin without body credentials never probes with platform keys", async () => {
  const scenario = startScenario({
    user: { id: "student-1" },
    roleCount: 0,
    provider: () => json({}),
  });
  try {
    const response = await loaded.handler(request(bearer(USER_TOKEN)));
    assertEquals(response.status, 200);
    assertEquals((await response.json()).configured, false);
    assertEquals(scenario.providerRequests().length, 0);
    assertPlatformAdminLookup(scenario.requests, "student-1");
  } finally {
    scenario.restore();
  }
});

for (const roleCount of ["error", "null"] as const) {
  Deno.test(`a role-lookup outage (${roleCount}) is a 503, not a 200/403 or a probe`, async () => {
    const scenario = startScenario({
      user: { id: "admin-1" },
      roleCount,
      provider: () => json({}),
    });
    try {
      const response = await loaded.handler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 503);
      assertEquals((await response.json()).error, "Connection test failed");
      assertEquals(scenario.providerRequests().length, 0);
    } finally {
      scenario.restore();
    }
  });
}

Deno.test("body credentials need no platform-role lookup", async () => {
  const scenario = startScenario({
    user: { id: "admin-1" },
    roleCount: "error",
    provider: () => json({}),
  });
  try {
    const response = await loaded.handler(
      request(bearer(USER_TOKEN), { api_key: "k", username: "u" }),
    );
    assertEquals(response.status, 200);
    assertEquals(
      scenario.requests.filter((r) => r.url.includes("/rest/v1/user_roles"))
        .length,
      0,
    );
  } finally {
    scenario.restore();
  }
});
