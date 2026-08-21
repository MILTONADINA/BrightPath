// INV-CONC-003 regression: supabase-js resolves with { error }; it never throws.
//
// THE BUG: both authorization-critical reads in this function destructured only
// `data`:
//
//   const { data: callerRoles } = await supabase.from("user_roles")…
//   const { data: planInstance } = await supabase.from("plan_instances")…
//
// PostgREST/network failures resolve as { data: null, error }, so a routine
// outage became a CONFIDENT WRONG FACT: a legitimate tenant-wide owner was told
// 403 Forbidden, and an existing plan instance was told 404 Not Found. Neither
// path reached the outer catch, so the 5xx handler never ran and no alarm fired.
//
// The fix reads `error` on both and answers 503 (retryable) instead.
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/generate-subscription-invoice/query-errors_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

/** Byte offset of `needle`, asserted present. */
function at(needle: string, label: string): number {
  const index = src.indexOf(needle);
  assert(index >= 0, `${label}: expected to find ${JSON.stringify(needle)}`);
  return index;
}

Deno.test("INV-CONC-003: the caller-roles read checks { error }", () => {
  const readAt = at(
    "const { data: callerRoles, error: callerRolesError } = await supabase",
    "user_roles read",
  );
  const guardAt = at("if (callerRolesError) {", "user_roles error guard");
  assert(
    guardAt > readAt,
    "the error guard must follow the read it guards",
  );
  // The gate that used to swallow the failure.
  const denialAt = at(
    "if (!normalizedRoles.some((r) => FINANCE_ADMIN_ROLES.includes(r.role)))",
    "role allowlist gate",
  );
  assert(
    guardAt < denialAt,
    "a roles-query outage must be answered BEFORE the 403 allowlist gate, " +
      "otherwise an outage is rendered as a denial",
  );
});

Deno.test("INV-CONC-003: the plan-instance read checks { error }", () => {
  const readAt = at(
    "const { data: planInstance, error: planInstanceError } = await supabase",
    "plan_instances read",
  );
  const guardAt = at("if (planInstanceError) {", "plan_instances error guard");
  const notFoundAt = at("if (!planInstance?.tenant_id) {", "404 branch");
  assert(guardAt > readAt, "the error guard must follow the read it guards");
  assert(
    guardAt < notFoundAt,
    "a plan-instance query outage must be answered BEFORE the 404 branch, " +
      "otherwise an outage is rendered as a missing plan",
  );
});

Deno.test("INV-CONC-003: both outages answer 503, not 403/404", () => {
  const rolesGuard = src.slice(
    at("if (callerRolesError) {", "user_roles error guard"),
    at("const FINANCE_ADMIN_ROLES", "role allowlist"),
  );
  assert(
    /status:\s*503/.test(rolesGuard),
    "a roles-query outage must answer 503 (retryable), never 403",
  );

  const planGuardStart = at("if (planInstanceError) {", "plan error guard");
  const planGuard = src.slice(
    planGuardStart,
    at("if (!planInstance?.tenant_id) {", "404 branch"),
  );
  assert(
    /status:\s*503/.test(planGuard),
    "a plan-instance outage must answer 503 (retryable), never 404",
  );
});

Deno.test("INV-CONC-003: no authorization read in this function drops { error }", () => {
  // Class-level sweep over THIS file: an unchecked `const { data: x } = await`
  // is the exact shape of the defect above.
  const unchecked = [...src.matchAll(/const \{\s*data:\s*(\w+)\s*\} = await/g)]
    .map((match) => match[1]);
  assert(
    unchecked.length === 0,
    `every supabase read must destructure { error }; unchecked: ${
      unchecked.join(", ")
    }`,
  );
});
