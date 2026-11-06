// Edge handler tests: authz denial, validation, provider errors, write { error } checks (supabase/AGENTS.md).
// INV-SEC-038, INV-SEC-039, INV-SEC-043 (a profiles / user_roles lookup outage is a 503, never a 403).
// Behavioural tests for test-whatsapp-connection: the REAL entrypoint and the
// REAL _shared/test-connection-auth.ts run against a stubbed network.
//
// Run:
//   bash scripts/test-edge-functions.sh \
//     supabase/functions/test-whatsapp-connection/handler_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  ANON_KEY,
  configureSupabaseEnv,
  request,
  SUPABASE_URL,
  USER_TOKEN,
} from "../_shared/testing/connection-test-harness.ts";
import {
  countResponse,
  installFetchStub,
  json,
} from "../_shared/testing/supabase-fetch-stub.ts";
import { handleTestWhatsappConnection } from "./index.ts";

configureSupabaseEnv();
// The exported handler is invoked directly so the behavioural-proof gate can trace
// its response. The rate limiter admits every call; the limiter itself is proven
// in connection-test-guards_test.ts (INV-SEC-041).
const callHandler = (req: Request): Promise<Response> =>
  handleTestWhatsappConnection(req, () => Promise.resolve(null));

const headers = { Authorization: `Bearer ${USER_TOKEN}` };
const SUBMITTED = { access_token: "tenant-token", phone_number_id: "123" };

interface Db {
  platformAdmin?: number | "error";
  profile?: "error" | { tenant_id: string | null; status: string };
  roles?: "error" | { role: string }[];
}

function startDb(db: Db) {
  return installFetchStub((r) => {
    if (r.url.startsWith(`${SUPABASE_URL}/auth/v1/user`)) {
      return json({ id: "user-1", aud: "authenticated" });
    }
    if (r.url.startsWith(`${SUPABASE_URL}/rest/v1/user_roles`)) {
      if (r.method === "HEAD") {
        return db.platformAdmin === "error"
          ? json({ message: "db down" }, 500)
          : countResponse(db.platformAdmin ?? 0);
      }
      return db.roles === "error"
        ? json({ message: "db down" }, 500)
        : json(db.roles ?? []);
    }
    if (r.url.startsWith(`${SUPABASE_URL}/rest/v1/profiles`)) {
      return db.profile === "error"
        ? json({ message: "db down" }, 500)
        : json([{
          archived_at: null,
          ...(db.profile ?? { tenant_id: null, status: "active" }),
        }]);
    }
    if (r.url.startsWith(`${SUPABASE_URL}/rest/v1/tenants`)) {
      return json([{ status: "active", is_active: true }]);
    }
    if (r.url.startsWith(SUPABASE_URL)) {
      return json({ message: "unexpected" }, 500);
    }
    return json({ id: "123" });
  });
}

const providerCalls = <T extends { url: string }>(requests: T[]) =>
  requests.filter((r) => !r.url.startsWith(SUPABASE_URL));

Deno.test("a platform-role lookup outage is a 503 and no probe", async () => {
  const stub = startDb({ platformAdmin: "error" });
  try {
    const response = await callHandler(request(headers, SUBMITTED));
    assertEquals(response.status, 503);
    assertEquals(providerCalls(stub.requests).length, 0);
  } finally {
    stub.restore();
  }
});

Deno.test("a profiles lookup outage is a 503, not a 403", async () => {
  const stub = startDb({ profile: "error" });
  try {
    const response = await callHandler(request(headers, SUBMITTED));
    assertEquals(response.status, 503);
    assertEquals(
      (await response.json()).error,
      "Unable to verify account status",
    );
    assertEquals(providerCalls(stub.requests).length, 0);
  } finally {
    stub.restore();
  }
});

Deno.test("a tenant user_roles lookup outage is a 503, not a 403", async () => {
  const stub = startDb({
    profile: { tenant_id: "t-1", status: "active" },
    roles: "error",
  });
  try {
    const response = await callHandler(request(headers, SUBMITTED));
    assertEquals(response.status, 503);
    assertEquals(providerCalls(stub.requests).length, 0);
  } finally {
    stub.restore();
  }
});

Deno.test("a profile with no tenant stays a 403", async () => {
  const stub = startDb({ profile: { tenant_id: null, status: "active" } });
  try {
    const response = await callHandler(request(headers, SUBMITTED));
    assertEquals(response.status, 403);
    assertEquals(providerCalls(stub.requests).length, 0);
  } finally {
    stub.restore();
  }
});

Deno.test("a tenant user without an admin role stays a 403", async () => {
  const stub = startDb({
    profile: { tenant_id: "t-1", status: "active" },
    roles: [{ role: "teacher" }],
  });
  try {
    const response = await callHandler(request(headers, SUBMITTED));
    assertEquals(response.status, 403);
    assertEquals(providerCalls(stub.requests).length, 0);
  } finally {
    stub.restore();
  }
});

Deno.test("a tenant admin probes with the submitted credentials only", async () => {
  const stub = startDb({
    profile: { tenant_id: "t-1", status: "active" },
    roles: [{ role: "principal" }],
  });
  try {
    const response = await callHandler(request(headers, SUBMITTED));
    assertEquals(response.status, 200);
    assertEquals((await response.json()).success, true);
    const calls = providerCalls(stub.requests);
    assertEquals(calls.length, 1);
    assertEquals(calls[0].url, "https://graph.facebook.com/v17.0/123");
  } finally {
    stub.restore();
  }
});

Deno.test("INV-SEC-038: a request without Authorization is a 401 and never reaches the database or WhatsApp", async () => {
  const stub = startDb({});
  try {
    const response = await callHandler(request({}, SUBMITTED));
    assertEquals(response.status, 401);
    assertEquals((await response.json()).error, "Missing authorization header");
    assertEquals(stub.requests.length, 0);
  } finally {
    stub.restore();
  }
});

Deno.test("INV-SEC-038: the public anon key is a 401, not a user, and is never probed with", async () => {
  const stub = startDb({
    profile: { tenant_id: "t-1", status: "active" },
    roles: [{ role: "principal" }],
  });
  try {
    const response = await callHandler(
      request({ Authorization: `Bearer ${ANON_KEY}` }, SUBMITTED),
    );
    assertEquals(response.status, 401);
    assertEquals((await response.json()).error, "Invalid or expired token");
    assertEquals(stub.requests.length, 0);
  } finally {
    stub.restore();
  }
});

Deno.test("INV-SEC-043: a tenant admin of another tenant is a 403 and no probe", async () => {
  // The caller belongs to t-1; the only admin grant is for t-2. The tenant read
  // must be scoped to the caller's own tenant, so no admin row is seen.
  const stub = installFetchStub((r) => {
    if (r.url.startsWith(`${SUPABASE_URL}/auth/v1/user`)) {
      return json({ id: "user-1", aud: "authenticated" });
    }
    if (r.url.startsWith(`${SUPABASE_URL}/rest/v1/user_roles`)) {
      if (r.method === "HEAD") return countResponse(0);
      const scope = new URL(r.url).searchParams.get("tenant_id");
      return json(scope === "eq.t-2" ? [{ role: "principal" }] : []);
    }
    if (r.url.startsWith(`${SUPABASE_URL}/rest/v1/profiles`)) {
      return json([{ tenant_id: "t-1", status: "active", archived_at: null }]);
    }
    if (r.url.startsWith(`${SUPABASE_URL}/rest/v1/tenants`)) {
      return json([{ status: "active", is_active: true }]);
    }
    return json({ id: "123" });
  });
  try {
    const response = await callHandler(request(headers, SUBMITTED));
    assertEquals(response.status, 403);
    assertEquals(providerCalls(stub.requests).length, 0);
  } finally {
    stub.restore();
  }
});

Deno.test("a platform admin with no submitted credentials probes with the platform credentials", async () => {
  Deno.env.set("WHATSAPP_ACCESS_TOKEN", "platform-token");
  Deno.env.set("WHATSAPP_PHONE_NUMBER_ID", "999");
  const stub = startDb({ platformAdmin: 1 });
  try {
    const response = await callHandler(request(headers));
    assertEquals(response.status, 200);
    assertEquals((await response.json()).success, true);
    const calls = providerCalls(stub.requests);
    assertEquals(calls.length, 1);
    assertEquals(calls[0].url, "https://graph.facebook.com/v17.0/999");
    assertEquals(
      calls[0].headers.get("Authorization"),
      "Bearer platform-token",
    );
  } finally {
    stub.restore();
    Deno.env.delete("WHATSAPP_ACCESS_TOKEN");
    Deno.env.delete("WHATSAPP_PHONE_NUMBER_ID");
  }
});

Deno.test("a tenant admin without submitted credentials is a 403: the platform credential is never used", async () => {
  Deno.env.set("WHATSAPP_ACCESS_TOKEN", "platform-token");
  Deno.env.set("WHATSAPP_PHONE_NUMBER_ID", "999");
  const stub = startDb({
    profile: { tenant_id: "t-1", status: "active" },
    roles: [{ role: "principal" }],
  });
  try {
    const response = await callHandler(request(headers));
    assertEquals(response.status, 403);
    assertEquals(providerCalls(stub.requests).length, 0);
  } finally {
    stub.restore();
    Deno.env.delete("WHATSAPP_ACCESS_TOKEN");
    Deno.env.delete("WHATSAPP_PHONE_NUMBER_ID");
  }
});

Deno.test("a platform-role lookup outage on the platform-credential path is a 503 and no probe", async () => {
  Deno.env.set("WHATSAPP_ACCESS_TOKEN", "platform-token");
  Deno.env.set("WHATSAPP_PHONE_NUMBER_ID", "999");
  const stub = startDb({
    platformAdmin: "error",
    profile: { tenant_id: "t-1", status: "active" },
  });
  try {
    const response = await callHandler(request(headers));
    assertEquals(response.status, 503);
    assertEquals(providerCalls(stub.requests).length, 0);
  } finally {
    stub.restore();
    Deno.env.delete("WHATSAPP_ACCESS_TOKEN");
    Deno.env.delete("WHATSAPP_PHONE_NUMBER_ID");
  }
});

