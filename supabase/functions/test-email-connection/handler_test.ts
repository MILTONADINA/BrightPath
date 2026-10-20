// Edge handler tests: authz denial, validation, provider errors, write { error } checks (supabase/AGENTS.md).
// Behavioural tests for test-email-connection (previously untested).
//
// The REAL entrypoint and the REAL _shared/test-connection-auth.ts run against a
// stubbed network, so each assertion observes the shipped decision path:
//   authz denial   - no header / anon key / bad token -> 401, non-admin -> 403,
//                    role-lookup outage -> 500; none may probe a provider with
//                    the platform's keys
//   provider errors- Resend down falls back to SendGrid, both down is a
//                    reported failure, a throwing fetch is not a 500
//   writes         - the function issues no Supabase write, so there is no
//                    `{ error }` to check; a test pins that, and a future
//                    write must add its own checked-error test
//
// Run:
//   bash scripts/test-edge-functions.sh \
//     supabase/functions/test-email-connection/handler_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  ANON_KEY,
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
const ADMIN = { user: { id: "admin-1" }, roleCount: 1 };

function withKeys(keys: { resend?: string; sendgrid?: string }) {
  for (
    const [name, value] of [
      ["RESEND_API_KEY", keys.resend],
      ["SENDGRID_API_KEY", keys.sendgrid],
    ] as const
  ) {
    if (value) Deno.env.set(name, value);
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
  withKeys({ resend: "re_platform" });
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
  withKeys({ resend: "re_platform" });
  const scenario = startScenario({ user: { id: "anon" }, roleCount: 1 });
  try {
    const response = await loaded.handler(request(bearer(ANON_KEY)));
    assertEquals(response.status, 401);
    assertEquals(scenario.requests.length, 0);
  } finally {
    scenario.restore();
  }
});

Deno.test("an invalid token -> 401 and no provider probe", async () => {
  withKeys({ resend: "re_platform" });
  const scenario = startScenario({ user: null });
  try {
    const response = await loaded.handler(request(bearer("garbage")));
    assertEquals(response.status, 401);
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
  }
});

Deno.test("an authenticated non-admin -> 403 and the platform key is never used", async () => {
  withKeys({ resend: "re_platform", sendgrid: "sg_platform" });
  const scenario = startScenario({ user: { id: "student-1" }, roleCount: 0 });
  try {
    const response = await loaded.handler(request(bearer(USER_TOKEN)));
    assertEquals(response.status, 403);
    assertEquals((await response.json()).error, "Forbidden");
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
  }
});

Deno.test("a role-lookup outage is a 500, not a 403 or a probe", async () => {
  withKeys({ resend: "re_platform" });
  const scenario = startScenario({
    user: { id: "admin-1" },
    roleCount: "error",
  });
  try {
    const response = await loaded.handler(request(bearer(USER_TOKEN)));
    assertEquals(response.status, 500);
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
  }
});

Deno.test("admin with no provider configured -> configured:false, no probe", async () => {
  withKeys({});
  const scenario = startScenario(ADMIN);
  try {
    const response = await loaded.handler(request(bearer(USER_TOKEN)));
    assertEquals(response.status, 200);
    const body = await response.json();
    assertEquals(body.success, false);
    assertEquals(body.configured, false);
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
  }
});

Deno.test("admin with Resend up -> provider resend, bearer is the platform key", async () => {
  withKeys({ resend: "re_platform" });
  const scenario = startScenario({
    ...ADMIN,
    provider: () => json({ data: [] }),
  });
  try {
    const response = await loaded.handler(request(bearer(USER_TOKEN)));
    assertEquals(response.status, 200);
    const body = await response.json();
    assertEquals(body.success, true);
    assertEquals(body.provider, "resend");
    const [probe] = scenario.providerRequests();
    assertEquals(probe.url, "https://api.resend.com/domains");
    assertEquals(probe.headers.get("Authorization"), "Bearer re_platform");
  } finally {
    scenario.restore();
  }
});

Deno.test("Resend rejecting falls back to SendGrid", async () => {
  withKeys({ resend: "re_platform", sendgrid: "sg_platform" });
  const scenario = startScenario({
    ...ADMIN,
    provider: (r) =>
      r.url.includes("resend") ? json({ message: "bad key" }, 401) : json({}),
  });
  try {
    const response = await loaded.handler(request(bearer(USER_TOKEN)));
    const body = await response.json();
    assertEquals(response.status, 200);
    assertEquals(body.provider, "sendgrid");
    assertEquals(scenario.providerRequests().length, 2);
  } finally {
    scenario.restore();
  }
});

Deno.test("every provider failing is a reported failure that leaks no provider text", async () => {
  withKeys({ resend: "re_platform", sendgrid: "sg_platform" });
  const scenario = startScenario({
    ...ADMIN,
    provider: (r) =>
      r.url.includes("resend")
        ? json({ message: "SECRET-DETAIL" }, 500)
        : (() => {
          throw new Error("network down SECRET-DETAIL");
        })(),
  });
  try {
    const response = await loaded.handler(request(bearer(USER_TOKEN)));
    assertEquals(response.status, 200);
    const text = await response.text();
    const body = JSON.parse(text);
    assertEquals(body.success, false);
    assertEquals(body.configured, true);
    assertEquals(body.message, "Email connection test failed");
    assert(!text.includes("SECRET-DETAIL"));
  } finally {
    scenario.restore();
  }
});

Deno.test("no Supabase write is ever issued", async () => {
  withKeys({ resend: "re_platform" });
  const scenario = startScenario({ ...ADMIN, provider: () => json({}) });
  try {
    await (await loaded.handler(request(bearer(USER_TOKEN)))).body?.cancel();
    assertEquals(scenario.supabaseWrites().length, 0);
  } finally {
    scenario.restore();
  }
});
