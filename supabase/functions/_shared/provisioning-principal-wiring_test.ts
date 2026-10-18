import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import type { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { createBulkCreateUsersHandler } from "../bulk-create-users/index.ts";
import { createBulkImportExecuteHandler } from "../bulk-import-execute/index.ts";

const deniedPrincipal = () =>
  Promise.resolve(
    { error: "Subscription is not active", status: 402 } as const,
  );

function clientTripwire(calls: string[]): typeof createClient {
  return (() => {
    calls.push("service-client-created");
    throw new Error("principal gate was bypassed");
  }) as typeof createClient;
}

Deno.test("bulk-create-users denies an ineligible principal before service-role effects", async () => {
  const clientCalls: string[] = [];
  const handler = createBulkCreateUsersHandler({
    resolveProvisioningPrincipal: deniedPrincipal,
    createClient: clientTripwire(clientCalls),
  });

  const response = await handler(
    new Request("https://edge.example.test/bulk-create-users", {
      method: "POST",
      headers: { origin: "https://brightpath.app" },
      body: JSON.stringify({}),
    }),
  );

  assertEquals(response.status, 402);
  assertStringIncludes(await response.text(), "Subscription is not active");
  assertEquals(clientCalls, []);
});

Deno.test("bulk-import-execute denies an ineligible principal before service-role effects", async () => {
  const clientCalls: string[] = [];
  const handler = createBulkImportExecuteHandler({
    resolveProvisioningPrincipal: deniedPrincipal,
    createClient: clientTripwire(clientCalls),
  });

  const response = await handler(
    new Request("https://edge.example.test/bulk-import-execute", {
      method: "POST",
      headers: { origin: "https://brightpath.app" },
      body: JSON.stringify({}),
    }),
  );

  assertEquals(response.status, 402);
  assertStringIncludes(await response.text(), "Subscription is not active");
  assertEquals(clientCalls, []);
});
