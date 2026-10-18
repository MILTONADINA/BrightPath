import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleWebauthnAuthenticate } from "./index.ts";

Deno.test("authentication options handler rejects a missing identifier", async () => {
  const response = await handleWebauthnAuthenticate(
    new Request("https://edge.test/webauthn-authenticate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    }),
  );

  assertEquals(response.status, 400);
  assertEquals(await response.json(), {
    error: "Email or userId is required",
  });
});
