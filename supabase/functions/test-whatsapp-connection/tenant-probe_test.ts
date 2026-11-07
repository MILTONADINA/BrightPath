import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  canProbeTenantWhatsApp,
  selectWhatsAppProbeCredentials,
} from "./tenant-probe.ts";
import {
  configureSupabaseEnv,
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

interface Grant {
  role: string;
  tenant_id: string;
  organization_id: string | null;
}

// A caller of tenant t-1 whose user_roles rows are `grants`. The stub applies the
// tenant and organization predicates the handler sends, the way PostgREST would,
// so the outcome depends on the query the handler actually makes.
function tenantCaller(grants: Grant[]) {
  return installFetchStub((r) => {
    if (r.url.startsWith(`${SUPABASE_URL}/auth/v1/user`)) {
      return json({ id: "user-1", aud: "authenticated" });
    }
    if (r.url.startsWith(`${SUPABASE_URL}/rest/v1/profiles`)) {
      return json([{ tenant_id: "t-1", status: "active", archived_at: null }]);
    }
    if (r.url.startsWith(`${SUPABASE_URL}/rest/v1/tenants`)) {
      return json([{ status: "active", is_active: true }]);
    }
    if (r.url.startsWith(`${SUPABASE_URL}/rest/v1/user_roles`)) {
      if (r.method === "HEAD") return countResponse(0);
      const params = new URL(r.url).searchParams;
      const tenantWide = params.get("organization_id") === "is.null";
      return json(
        grants
          .filter((g) =>
            params.get("tenant_id") === `eq.${g.tenant_id}` &&
            (!tenantWide || g.organization_id === null)
          )
          .map(({ role }) => ({ role })),
      );
    }
    return json({ id: "123" });
  });
}

function submittedProbe(): Request {
  return new Request("https://stub.supabase.test/fn", {
    method: "POST",
    headers: { Authorization: `Bearer ${USER_TOKEN}` },
    body: JSON.stringify({ access_token: "tenant-token", phone_number_id: "123" }),
  });
}

Deno.test("INV-SEC-043: R97-43: tenant admins probe the credentials submitted by the dialog", () => {
  assert(canProbeTenantWhatsApp([{ role: "admin" }]));
  assert(canProbeTenantWhatsApp([{ role: "principal" }]));
  assertEquals(
    selectWhatsAppProbeCredentials(
      {
        access_token: "tenant-token",
        phone_number_id: "1234567890",
      },
      { accessToken: "platform-token", phoneNumberId: "platform-phone" },
    ),
    {
      kind: "submitted",
      accessToken: "tenant-token",
      phoneNumberId: "1234567890",
    },
  );
});

Deno.test("INV-SEC-044: a non-numeric phone_number_id is invalid, never submitted", () => {
  for (const phone of ["..", ".", "1/2", "12a", "1 2", "%2e%2e", ""]) {
    assertEquals(
      selectWhatsAppProbeCredentials(
        { access_token: "t", phone_number_id: phone },
        { accessToken: "platform-token", phoneNumberId: "999" },
      ),
      { kind: "invalid" },
    );
  }
});

Deno.test("INV-SEC-043: R97-43: non-administrators cannot use the tenant credential probe", () => {
  for (const role of ["teacher", "student", "parent", "finance", null]) {
    assertEquals(canProbeTenantWhatsApp([{ role }]), false);
  }
});

Deno.test("INV-SEC-043: R97-43: partial submitted credentials fail instead of falling back to platform secrets", () => {
  assertEquals(
    selectWhatsAppProbeCredentials(
      { access_token: "tenant-token" },
      { accessToken: "platform-token", phoneNumberId: "platform-phone" },
    ),
    { kind: "invalid" },
  );
});

Deno.test("INV-SEC-043: R97-43: the provider probe follows the tenant-scoped role check, and only a tenant-wide grant passes it", async () => {
  const stub = tenantCaller([
    { role: "principal", tenant_id: "t-1", organization_id: null },
  ]);
  try {
    const response = await handleTestWhatsappConnection(
      submittedProbe(),
      () => Promise.resolve(null),
    );
    assertEquals(response.status, 200);
    const roleRead = stub.requests.findIndex((r) =>
      r.url.includes("/rest/v1/user_roles") && r.method !== "HEAD"
    );
    const probe = stub.requests.findIndex((r) =>
      r.url.startsWith("https://graph.facebook.com/")
    );
    assert(roleRead >= 0, "the tenant admin role must be read");
    assert(probe > roleRead, "the probe must follow the role check");
    const params = new URL(stub.requests[roleRead].url).searchParams;
    assertEquals(params.get("tenant_id"), "eq.t-1");
    assertEquals(params.get("organization_id"), "is.null");
  } finally {
    stub.restore();
  }
});

Deno.test("INV-SEC-039: a school-scoped admin row never authorises the tenant probe, and no lookup names school_id", async () => {
  const stub = tenantCaller([
    { role: "principal", tenant_id: "t-1", organization_id: "school-1" },
  ]);
  try {
    const response = await handleTestWhatsappConnection(
      submittedProbe(),
      () => Promise.resolve(null),
    );
    assertEquals(response.status, 403);
    assertEquals(
      stub.requests.filter((r) => !r.url.startsWith(SUPABASE_URL)).length,
      0,
    );
    assert(
      !stub.requests.some((r) => r.url.includes("school_id")),
      "user_roles has no school_id column since migration 20260504000001",
    );
  } finally {
    stub.restore();
  }
});
