// INV-TIME-001 — the day printed on an official academic document MUST come
// from the tenant's timezone.
//
// THE BUG: the report-card footer rendered
//
//     Generated on ${new Date().toLocaleDateString("en-US", {...})}
//
// with no `timeZone`, so the day came from the Deno edge runtime's zone (UTC).
// A card produced at 01:00 EAT on 22 Aug for a Nairobi school printed
// "Generated on August 21, 2026" — a dated academic record carrying a day the
// school was never on. The backend's own report-card PDF already resolves the
// tenant zone for exactly this line (report-cards-pdf.service.ts:180).
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/generate-report-card/generated-on_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { formatGeneratedOn } from "./generated-on.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
const code = source
  .split("\n")
  .filter((line) => !line.trim().startsWith("//"))
  .join("\n");

Deno.test("INV-TIME-001: 01:00 EAT on 22 Aug prints 22 August, not 21", () => {
  // 2026-08-21T22:00Z is already 2026-08-22T01:00 in Nairobi.
  const instant = new Date("2026-08-21T22:00:00Z");
  assertEquals(
    instant.toISOString().slice(0, 10),
    "2026-08-21",
    "sanity: UTC still says the 21st",
  );

  assertEquals(formatGeneratedOn(instant, "Africa/Nairobi"), "August 22, 2026");
});

Deno.test("one instant, two tenants, two correct school days", () => {
  const instant = new Date("2026-08-21T22:00:00Z");
  assertEquals(formatGeneratedOn(instant, "Africa/Lagos"), "August 21, 2026");
  assertEquals(formatGeneratedOn(instant, "Africa/Nairobi"), "August 22, 2026");
});

Deno.test("FAIL CLOSED: an unusable zone yields no day at all", () => {
  // No plausible default: a document dated in the wrong zone is worse than a
  // document that was not produced.
  assertEquals(formatGeneratedOn(new Date(), "Not/AZone"), null);
  assertEquals(formatGeneratedOn(new Date(), ""), null);
  assertEquals(formatGeneratedOn(new Date(), null), null);
  assertEquals(formatGeneratedOn(new Date(), undefined), null);
});

Deno.test("WIRING: the handler resolves the tenant zone and fails closed", () => {
  assert(
    /\.from\(\s*["']tenants["']\s*\)[\s\S]{0,200}\.select\(\s*["'][^"']*timezone/
      .test(code),
    "the report card must read the tenant's configured timezone",
  );
  assert(
    /tenantTimezoneError\s*\|\|\s*!tenantRow\?\.timezone[\s\S]{0,120}reportCardReadUnavailable/
      .test(code),
    "an unresolved tenant zone must be an outage (503), not a UTC fallback",
  );
  assert(
    /formatGeneratedOn\(\s*new Date\(\)\s*,\s*tenantRow\.timezone\s*\)/.test(
      code,
    ),
    "the generation day must be formatted in the tenant's zone",
  );
  assert(
    /if\s*\(!generatedOn\)[\s\S]{0,120}reportCardReadUnavailable/.test(code),
    "a zone that cannot format a day must fail closed too",
  );
});

Deno.test("WIRING: the renderer has no clock of its own", () => {
  // The renderer must be handed the day as data — it must not be able to reach
  // for the host clock at all.
  const rendererIndex = code.indexOf("function generateReportCardHTML");
  assert(rendererIndex > 0, "the renderer must exist");
  const renderer = code.slice(rendererIndex);
  assertFalse(
    /toLocaleDateString\(/.test(renderer),
    "toLocaleDateString with no timeZone renders the RUNTIME's day",
  );
  assertFalse(
    /new Date\(\)/.test(renderer),
    "the renderer must not read the host clock",
  );
  assert(
    /Generated on \$\{data\.generated_on\}/.test(renderer),
    "the footer must print the tenant-resolved day it was handed",
  );
});
