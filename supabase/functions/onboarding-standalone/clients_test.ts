import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { createStandaloneOnboardingClients } from "./clients.ts";

Deno.test("standalone onboarding authenticates with anon+JWT but mutates with a plain service client", () => {
  const calls: Array<{
    url: string;
    key: string;
    options?: unknown;
  }> = [];
  const factory = (url: string, key: string, options?: unknown) => {
    calls.push({ url, key, options });
    return { key, options };
  };

  const clients = createStandaloneOnboardingClients(
    factory,
    "https://project.supabase.co",
    "anon-key",
    "service-key",
    "Bearer user-jwt",
  );

  assertEquals(calls, [
    {
      url: "https://project.supabase.co",
      key: "anon-key",
      options: {
        global: { headers: { Authorization: "Bearer user-jwt" } },
      },
    },
    {
      url: "https://project.supabase.co",
      key: "service-key",
      options: undefined,
    },
  ]);
  assertEquals(clients.authClient.key, "anon-key");
  assertEquals(clients.serviceClient.key, "service-key");
});

Deno.test("handler authenticates with anon plus JWT and forwards writes to the canonical backend", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(
    src.includes("global: { headers: { Authorization: authorization } }") &&
      src.includes("authClient.auth.getUser()") &&
      src.includes("dependencies.proxy ?? proxyStandaloneOnboarding"),
    true,
  );
  assertEquals(
    src.includes("SUPABASE_SERVICE_ROLE_KEY") || src.includes("serviceClient"),
    false,
    "the serving entrypoint must own no service-role mutation client",
  );
});
