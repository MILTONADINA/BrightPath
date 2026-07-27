import {
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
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

Deno.test("handler authenticates with authClient and performs writes with serviceClient", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(
    src.includes("createStandaloneOnboardingClients(") &&
      src.includes("serviceClient: supabase") &&
      src.includes("authClient.auth.getUser()"),
    true,
  );
  assertEquals(
    src.includes("global: { headers: { Authorization: authHeader } }"),
    false,
    "the serving entrypoint must not recreate the caller-scoped service client",
  );
});
