// Regression test for R4-27: edge-function CORS MUST use an exact-origin
// allowlist, never a startsWith() prefix match (CWE-942).
//
// Before the fix, 56 edge functions resolved the Access-Control-Allow-Origin
// header with `ALLOWED_ORIGINS.some((o) => origin.startsWith(o))`. That prefix
// match echoes look-alike origins such as
// `https://bright-path-ten.vercel.app.evil.com`, which start with an allowed
// prefix but are attacker-controlled domains. These tests assert that the
// shared helper rejects such origins (falling back to the canonical origin)
// and that no edge function reintroduces the prefix-match anti-pattern.
//
// Run: deno test --allow-read supabase/functions/_shared/cors_test.ts
import {
  assert,
  assertEquals,
  assertNotEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { corsHeaders, handleCors } from "./cors.ts";

const CANONICAL = "https://bright-path-ten.vercel.app";

Deno.test("R4-27: an exact allowed origin is echoed back", () => {
  for (
    const o of [
      "https://bright-path-ten.vercel.app",
      "https://marketing-plum-sigma.vercel.app",
      "http://localhost:8080",
      "http://localhost:3000",
    ]
  ) {
    assertEquals(corsHeaders(o)["Access-Control-Allow-Origin"], o);
  }
});

Deno.test("R4-27: an allowed origin with a trailing slash is normalized and echoed", () => {
  assertEquals(
    corsHeaders("https://bright-path-ten.vercel.app/")[
      "Access-Control-Allow-Origin"
    ],
    "https://bright-path-ten.vercel.app/",
  );
});

Deno.test("R4-27: a look-alike origin is NOT echoed (CWE-942 prefix-match defeated)", () => {
  // These all pass a naive startsWith() check against an allowed prefix but
  // are attacker-controlled. They MUST fall back to the canonical origin.
  const lookAlikes = [
    "https://bright-path-ten.vercel.app.evil.com",
    "https://bright-path-ten.vercel.app.attacker.io",
    "http://localhost:8080.evil.com",
    "https://marketing-plum-sigma.vercel.app.phish.net",
  ];
  for (const evil of lookAlikes) {
    const allowOrigin = corsHeaders(evil)["Access-Control-Allow-Origin"];
    assertNotEquals(
      allowOrigin,
      evil,
      `look-alike origin ${evil} must not be echoed`,
    );
    assertEquals(allowOrigin, CANONICAL);
  }
});

Deno.test("R4-27: an entirely foreign origin falls back to the canonical origin", () => {
  assertEquals(
    corsHeaders("https://evil.example")["Access-Control-Allow-Origin"],
    CANONICAL,
  );
});

Deno.test("R4-27: a missing origin falls back to the canonical origin", () => {
  assertEquals(corsHeaders(null)["Access-Control-Allow-Origin"], CANONICAL);
  assertEquals(corsHeaders(undefined)["Access-Control-Allow-Origin"], CANONICAL);
});

Deno.test("R4-27: handleCors answers a preflight with the resolved (safe) origin", () => {
  const evilReq = new Request("https://api.example/x", {
    method: "OPTIONS",
    headers: { origin: "https://bright-path-ten.vercel.app.evil.com" },
  });
  const res = handleCors(evilReq);
  assert(res !== null, "OPTIONS must be handled");
  assertEquals(
    res!.headers.get("Access-Control-Allow-Origin"),
    CANONICAL,
  );
});

// Regression (M-Pesa subscription CORS): the initiate-mpesa-payment function
// previously defined its OWN hardcoded CORS allowlist that fell back to
// http://localhost:5173 and omitted the deployed portal origin
// https://bright-path-ten.vercel.app, so the browser blocked the owner
// subscription STK-push response in production. It MUST derive CORS headers
// from the centralized ../_shared/cors.ts helper (which includes the portal
// origin) instead of a local allowlist.
Deno.test("initiate-mpesa-payment derives CORS from the shared allowlist (portal origin included)", async () => {
  const src = await Deno.readTextFile(
    new URL("../initiate-mpesa-payment/index.ts", import.meta.url),
  );
  // Positive: imports the centralized helper.
  assert(
    /import\s*\{[^}]*\bcorsHeaders\b[^}]*\}\s*from\s*["']\.\.\/_shared\/cors\.ts["']/
      .test(src),
    "initiate-mpesa-payment must import corsHeaders from ../_shared/cors.ts",
  );
  // Negative: no local hardcoded allowlist that omits the portal origin.
  assert(
    !/\ballowedOrigins\b\s*=/.test(src),
    "initiate-mpesa-payment must not define a local allowedOrigins allowlist",
  );
  assert(
    !/getCorsHeaders\s*=/.test(src),
    "initiate-mpesa-payment must not define a local getCorsHeaders helper",
  );
  // The centralized helper echoes the deployed portal origin (not localhost).
  assertEquals(
    corsHeaders("https://bright-path-ten.vercel.app")[
      "Access-Control-Allow-Origin"
    ],
    "https://bright-path-ten.vercel.app",
  );
});

// Static guard: no edge function may reintroduce the prefix-match CORS pattern.
// This walks every functions/*/index.ts and fails if the CWE-942 idiom returns.
Deno.test("R4-27: no edge function uses startsWith()-based CORS origin matching", async () => {
  // _shared/cors_test.ts lives at supabase/functions/_shared/ — climb to functions/.
  const functionsDir = new URL("../", import.meta.url);
  const offenders: string[] = [];
  for await (const entry of Deno.readDir(functionsDir)) {
    if (!entry.isDirectory || entry.name.startsWith("_")) continue;
    const indexPath = new URL(`${entry.name}/index.ts`, functionsDir);
    let source: string;
    try {
      source = await Deno.readTextFile(indexPath);
    } catch {
      continue; // no index.ts in this directory
    }
    // The exact CWE-942 idiom: matching an origin by allowlist prefix.
    if (/origin\.startsWith\(\s*\w+\s*\)/.test(source)) {
      offenders.push(entry.name);
    }
  }
  assertEquals(
    offenders,
    [],
    `edge functions still using startsWith() CORS (CWE-942): ${
      offenders.join(", ")
    }`,
  );
});
