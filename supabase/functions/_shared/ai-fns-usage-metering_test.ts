// Regression test (business-logic): the three template-based AI edge functions
// metered usage with a supabase-js upsert that wrote a literal count_value: 1.
// supabase-js upsert REPLACES the conflicting row's columns, so every call
// pinned count_value back to 1 — the running total never accumulated and the
// per-tenant AI quota/billing meter was silently defeated (a tenant could
// generate unlimited AI homework while the meter read 1). The canonical backend
// path (backend/src/entitlements/entitlements-quota.service.ts incrementUsage)
// increments atomically via ON CONFLICT DO UPDATE SET
// count_value = count_value + 1.
//
// Fix: call the increment_usage_counter RPC (which does the atomic add) instead
// of upserting a literal count_value. This walks the real source files and FAILS
// against the pre-fix code.
//
// Run: deno test --allow-read supabase/functions/_shared/ai-fns-usage-metering_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const functionsDir = new URL("../", import.meta.url);

async function read(fn: string): Promise<string> {
  return await Deno.readTextFile(new URL(`${fn}/index.ts`, functionsDir));
}

const AI_FUNCTIONS: Array<{ fn: string; counterKey: string }> = [
  { fn: "ai-suggest-message", counterKey: "ai_messages" },
  { fn: "ai-generate-homework", counterKey: "ai_homework" },
  { fn: "ai-translate", counterKey: "ai_translations" },
];

for (const { fn, counterKey } of AI_FUNCTIONS) {
  Deno.test(`metering: ${fn} increments via the atomic RPC, not a clobbering upsert`, async () => {
    const src = await read(fn);
    if (src.includes("retiredEdgeResponse")) {
      assert(
        !src.includes("increment_usage_counter") &&
          !src.includes('from("usage_counters")'),
        `${fn} is retired and must perform no generation or metering write`,
      );
      return;
    }

    // Must use the atomic increment RPC keyed by counter_key.
    assert(
      /\.rpc\(\s*["']increment_usage_counter["']/.test(src),
      `${fn} must call the increment_usage_counter RPC for atomic metering`,
    );
    assert(
      src.includes(`p_counter_key: "${counterKey}"`),
      `${fn} must pass p_counter_key: "${counterKey}" to the increment RPC`,
    );

    // Must NOT upsert usage_counters with a literal count_value (that clobbers
    // the running total back to the literal on every call).
    assert(
      !/from\(\s*["']usage_counters["']\s*\)\s*\.upsert/.test(src),
      `${fn} must not upsert usage_counters with a literal count_value (clobbers the meter)`,
    );
  });
}

// The increment RPC must exist as a migration (none shipped previously), and it
// must do the atomic add, mirroring the canonical backend metering path.
Deno.test("metering: increment_usage_counter migration defines an atomic ON CONFLICT add", async () => {
  // Locate the migration by NAME, not by hardcoded timestamp. Pinning the exact
  // filename made this test go red the moment the migration was renumbered
  // (20260620090000 -> 20260709130000) even though the DDL it checks was
  // unchanged and correct — a false failure that sat unnoticed because nothing
  // in CI ran the Deno suite.
  const migrationsDir = new URL("../../migrations/", import.meta.url);
  const names: string[] = [];
  for await (const entry of Deno.readDir(migrationsDir)) {
    if (entry.isFile && entry.name.endsWith("_increment_usage_counter.sql")) {
      names.push(entry.name);
    }
  }
  assert(
    names.length > 0,
    "no *_increment_usage_counter.sql migration found — the RPC the metering path calls has no DDL",
  );
  const migration = await Deno.readTextFile(
    new URL(names.sort().at(-1)!, migrationsDir),
  );
  assert(
    /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.increment_usage_counter/i.test(
      migration,
    ),
    "migration must define public.increment_usage_counter",
  );
  assert(
    /count_value\s*=\s*public\.usage_counters\.count_value\s*\+\s*p_increment/i
      .test(migration),
    "migration must increment count_value atomically (count_value + p_increment)",
  );
});
