// Regression test (R6-AI): the three template-based AI edge functions used to
// trust a tenantId taken straight from the request body. For ai-suggest-message
// that meant the per-tenant "AI disabled" gate (ai_settings.templates_enabled)
// could be bypassed: a caller whose OWN tenant had AI disabled could send any
// non-own/garbage tenantId so the RLS-scoped ai_settings lookup matched no row,
// aiSettings was null, and the 403 was skipped. The body tenantId also keyed the
// usage_counters upsert. Fix: derive the tenant from the verified JWT via
// resolveCallerTenant and drop tenantId from the body — mirroring every other
// service-role edge function (see report-fns-tenant-scope_test.ts).
//
// This walks the real source files and FAILS against the pre-fix code.
//
// Run: deno test --allow-read supabase/functions/_shared/ai-fns-tenant-scope_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const functionsDir = new URL("../", import.meta.url);

async function read(fn: string): Promise<string> {
  return await Deno.readTextFile(new URL(`${fn}/index.ts`, functionsDir));
}

const AI_FUNCTIONS = [
  "ai-suggest-message",
  "ai-generate-homework",
  "ai-translate",
];

for (const fn of AI_FUNCTIONS) {
  Deno.test(`R6-AI: ${fn} derives the tenant from the JWT via resolveCallerTenant`, async () => {
    const src = await read(fn);
    if (src.includes("retiredEdgeResponse")) {
      assert(
        !src.includes("createClient"),
        `${fn} is retired and must perform no tenant-scoped database work`,
      );
      return;
    }
    assert(
      src.includes("resolveCallerTenant"),
      `${fn} must call resolveCallerTenant to validate the JWT + derive the tenant`,
    );
  });

  Deno.test(`R6-AI: ${fn} no longer reads tenantId from the request body`, async () => {
    const src = await read(fn);
    // The body destructure must not pull a tenantId, and the RequestBody type
    // must not declare one — the tenant is authoritative from the JWT only.
    assert(
      !/\btenantId\b\s*[,}=:]/.test(
        src.slice(src.indexOf("interface RequestBody"), src.indexOf("serve(")),
      ),
      `${fn} must not declare tenantId on RequestBody`,
    );
    assert(
      !/const\s*\{[^}]*\btenantId\b[^}]*\}\s*=\s*body/.test(src),
      `${fn} must not destructure tenantId from the request body`,
    );
  });

  Deno.test(`R6-AI: ${fn} keys its tenant lookups on the verified caller tenant`, async () => {
    const src = await read(fn);
    if (src.includes("retiredEdgeResponse")) {
      assert(
        !src.includes(".from("),
        `${fn} is retired and must perform no tenant lookup`,
      );
      return;
    }
    // The single source of tenantId must be caller.tenantId.
    assert(
      /const\s+tenantId\s*=\s*caller\.tenantId/.test(src),
      `${fn} must assign tenantId from caller.tenantId`,
    );
  });

  Deno.test(`R6-AI: ${fn} drops the JWT-in-global-headers RLS anti-pattern`, async () => {
    const src = await read(fn);
    // Passing the JWT in global.headers gives a false sense of RLS protection on
    // a service-role-shaped flow; the tenant gate must not depend on that idiom.
    assert(
      !/global:\s*\{\s*headers:\s*\{\s*Authorization/.test(src),
      `${fn} must not pass the caller JWT into a client's global.headers`,
    );
  });
}

// ai-suggest-message specifically: the AI-disabled (templates_enabled) gate must
// be keyed on the verified tenant so it cannot be bypassed with a foreign id.
Deno.test("R6-AI: ai-suggest-message gates templates_enabled on the verified tenant", async () => {
  const src = await read("ai-suggest-message");
  if (src.includes("retiredEdgeResponse")) {
    assert(
      !src.includes("createClient") && !src.includes('.from("ai_settings")'),
      "the retired suggestion endpoint must perform no generation or settings work",
    );
    return;
  }

  const callerIdx = src.indexOf("resolveCallerTenant");
  const settingsIdx = src.indexOf('.from("ai_settings")');
  const gateIdx = src.indexOf("templates_enabled");
  const scopeIdx = src.search(/\.eq\(\s*["']tenant_id["']\s*,\s*tenantId\s*\)/);

  assert(callerIdx >= 0, "must validate the caller via resolveCallerTenant");
  assert(settingsIdx >= 0, "must read ai_settings");
  assert(gateIdx >= 0, "must gate on templates_enabled");
  assert(
    scopeIdx >= 0,
    "must scope the ai_settings lookup by the verified tenant",
  );

  assert(
    callerIdx < settingsIdx && callerIdx < scopeIdx,
    "the tenant must be resolved from the JWT before the ai_settings gate query",
  );

  // The gate must read the flag where the portal toggle actually writes it: the
  // JSONB `settings` column of the feature_key='detailed' row (a flat
  // `templates_enabled` column does not exist on ai_settings). Without the
  // feature_key filter the gate selects the wrong shape / errors on multiple
  // rows, so the disabled-template 403 silently never fires.
  assert(
    /\.eq\(\s*["']feature_key["']\s*,\s*["']detailed["']\s*\)/.test(src),
    "must filter the ai_settings lookup by feature_key='detailed'",
  );
  assert(
    /\.select\(\s*["']settings["']\s*\)/.test(src),
    "must select the JSONB settings column (templates_enabled is nested there)",
  );
  assert(
    /settings\s*as\s*Record<string,\s*unknown>[^)]*\)?\??\.templates_enabled/
      .test(src) || /\)\?\.templates_enabled/.test(src),
    "must read templates_enabled out of the nested settings JSON",
  );

  // The lookup error must NOT be swallowed — a future schema/store divergence
  // must fail closed (non-2xx) rather than silently disabling the gate.
  assert(
    /error:\s*aiErr/.test(src) && /if\s*\(\s*aiErr\s*\)/.test(src),
    "must surface and fail closed on the ai_settings lookup error",
  );
});
