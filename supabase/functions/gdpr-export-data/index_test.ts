import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  CANONICAL_GDPR_EXPORT_ROUTE,
  handleRetiredGdprExport,
} from "./index.ts";

Deno.test("INV-CONTRACT-006: incomplete legacy portability export is retired", async () => {
  const response = handleRetiredGdprExport(
    new Request("https://edge.test/gdpr-export-data", { method: "POST" }),
  );
  assertEquals(response.status, 410);
  const payload = await response.json();
  assertStringIncludes(payload.error, "incomplete");
  assertEquals(payload.canonical_route, CANONICAL_GDPR_EXPORT_ROUTE);
});

Deno.test("retired GDPR export keeps CORS preflight", async () => {
  const response = handleRetiredGdprExport(
    new Request("https://edge.test/gdpr-export-data", { method: "OPTIONS" }),
  );
  assertEquals(response.status, 200);
  assertEquals(await response.text(), "ok");
});
