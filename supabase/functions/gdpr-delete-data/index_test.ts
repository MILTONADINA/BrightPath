import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { CANONICAL_GDPR_ERASURE_ROUTE, handleGdprDeleteData } from "./index.ts";

Deno.test("INV-SEC-013/INV-CONC-006: every legacy erasure body is retired without effects", async () => {
  for (
    const body of [
      {},
      { confirmDelete: 1 },
      { confirmDelete: "true" },
      { confirmDelete: true },
    ]
  ) {
    const response = handleGdprDeleteData(
      new Request("https://edge.test/gdpr-delete-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
    assertEquals(response.status, 410);
    const payload = await response.json();
    assertStringIncludes(payload.error, "retired");
    assertEquals(payload.canonical_route, CANONICAL_GDPR_ERASURE_ROUTE);
  }
});

Deno.test("retired GDPR erasure keeps CORS preflight", async () => {
  const response = handleGdprDeleteData(
    new Request("https://edge.test/gdpr-delete-data", { method: "OPTIONS" }),
  );
  assertEquals(response.status, 200);
  assertEquals(await response.text(), "ok");
});
