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
  bindHandler,
  configureSupabaseEnv,
  request,
  startScenario,
  USER_TOKEN,
} from "../_shared/testing/connection-test-harness.ts";
import { json } from "../_shared/testing/supabase-fetch-stub.ts";
import { handleTestSmsConnection } from "./index.ts";

configureSupabaseEnv();
const loaded = bindHandler(handleTestSmsConnection);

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
    // Dev's contract (INV-SEC-038/042): the platform-credential fallback is
    // refused 403 for a non-platform caller, still with no provider request.
    assertEquals(response.status, 403);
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
      assertEquals(
        (await response.json()).error,
        "Authorization check unavailable; please retry",
      );
      assertEquals(scenario.providerRequests().length, 0);
    } finally {
      scenario.restore();
    }
  });
}

// INV-SEC-043 supersedes "body credentials need no role lookup": submitted
// credentials are probed only for a tenant or platform administrator.
Deno.test("a tenant admin's body credentials are probed without a platform role", async () => {
  const scenario = startScenario({
    user: { id: "admin-1" },
    roleCount: 0,
    tenantRoles: ["admin"],
    provider: () => json({}),
  });
  try {
    const response = await loaded.handler(
      request(bearer(USER_TOKEN), { api_key: "k", username: "u" }),
    );
    assertEquals(response.status, 200);
    assertEquals(scenario.providerRequests().length > 0, true);
  } finally {
    scenario.restore();
  }
});

Deno.test("a tenant member without an admin role cannot probe body credentials", async () => {
  const scenario = startScenario({
    user: { id: "teacher-1" },
    roleCount: 0,
    tenantRoles: ["teacher"],
    provider: () => json({}),
  });
  try {
    const response = await loaded.handler(
      request(bearer(USER_TOKEN), { api_key: "k", username: "u" }),
    );
    assertEquals(response.status, 403);
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
  }
});

Deno.test("a role-lookup outage on body credentials is a 503 and no probe", async () => {
  const scenario = startScenario({
    user: { id: "admin-1" },
    roleCount: "error",
    provider: () => json({}),
  });
  try {
    const response = await loaded.handler(
      request(bearer(USER_TOKEN), { api_key: "k", username: "u" }),
    );
    assertEquals(response.status, 503);
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
  }
});
