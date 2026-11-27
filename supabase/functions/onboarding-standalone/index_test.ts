import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleStandaloneOnboarding } from "./index.ts";

const BODY = {
  school_name: "Bright School",
  school_type: "primary",
  country: "KE",
  admin_email: "untrusted@example.test",
  admin_name: "Owner",
};

function request(): Request {
  return new Request("https://edge.example.test/onboarding-standalone", {
    method: "POST",
    headers: {
      Authorization: "Bearer jwt-1",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(BODY),
  });
}

const configuredEnv = (name: string) =>
  ({
    SUPABASE_URL: "https://project.supabase.co",
    SUPABASE_ANON_KEY: "anon-key",
    BACKEND_URL: "https://api.example.test",
  })[name];

Deno.test("a resolved authentication read error fails closed before the canonical mutation", async () => {
  let proxyCalls = 0;
  const response = await handleStandaloneOnboarding(request(), {
    getEnv: configuredEnv,
    authenticate: () =>
      Promise.resolve({ user: null, error: { message: "database timeout" } }),
    proxy: () => {
      proxyCalls += 1;
      return Promise.resolve({
        status: 201,
        body: { success: true },
        contentType: "application/json",
      });
    },
  });

  assertEquals(response.status, 401);
  assertEquals(proxyCalls, 0);
});

Deno.test("the verified identity and canonical response pass through", async () => {
  let forwarded: Record<string, unknown> | undefined;
  const response = await handleStandaloneOnboarding(request(), {
    getEnv: configuredEnv,
    authenticate: () =>
      Promise.resolve({
        user: { id: "user-1", email: "verified@example.test" },
        error: null,
      }),
    proxy: (input) => {
      forwarded = input as unknown as Record<string, unknown>;
      return Promise.resolve({
        status: 201,
        body: { success: true, tenant_id: "tenant-1" },
        contentType: "application/json",
      });
    },
  });

  assertEquals(response.status, 201);
  assertEquals(await response.json(), {
    success: true,
    tenant_id: "tenant-1",
  });
  assertEquals(forwarded?.userId, "user-1");
  assertEquals(forwarded?.authenticatedEmail, "verified@example.test");
  assertEquals(forwarded?.authorization, "Bearer jwt-1");
});

Deno.test("missing canonical configuration fails closed without local writes", async () => {
  let proxyCalls = 0;
  const response = await handleStandaloneOnboarding(request(), {
    getEnv: (name) => name === "BACKEND_URL" ? undefined : configuredEnv(name),
    authenticate: () =>
      Promise.resolve({
        user: { id: "user-1", email: "verified@example.test" },
        error: null,
      }),
    proxy: () => {
      proxyCalls += 1;
      return Promise.resolve({
        status: 201,
        body: { success: true },
        contentType: "application/json",
      });
    },
  });

  assertEquals(response.status, 503);
  assertEquals(proxyCalls, 0);
});
