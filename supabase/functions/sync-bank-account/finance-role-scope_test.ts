// INV-TENANCY-002 — organization scope is not tenant scope.
//
// THE BUG: the finance gate read
//
//     .from("user_roles").select("role")
//       .eq("user_id", caller.userId).eq("tenant_id", tenantId)
//
// and then checked only that SOME row's `role` was in FINANCE_ADMIN_ROLES. But
// `user_roles` rows are SCHOOL-scoped and a tenant holds many schools, so a
// capability and the organization it applies to must come from the SAME row.
// `bank_accounts` carries `tenant_id` and NO `organization_id`
// (schema.prisma:6600-6618) — the record is tenant-wide — so only a role row
// with `organization_id IS NULL` may authorize it.
//
// Unlike the OAuth sibling this handler REACHES the resource before bailing
// out: a school-A `bursar` passed the gate, the tenant-wide `bank_accounts` row
// was fetched, and the 404-vs-unavailable split became an existence oracle over
// every bank account in the tenant. The shape used by the sibling billing
// functions (create-stripe-payment-intent:134, initiate-mpesa-payment) is
// `.is("organization_id", null)`.
//
// This is a source-wiring test: index.ts calls `serve()` at import time, so it
// cannot be imported without booting a listener — the same way log-write_test
// .ts:111 and guardian-link_test.ts:267 prove wiring in this tree.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/sync-bank-account/finance-role-scope_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
const code = source
  .split("\n")
  .filter((line) => !line.trim().startsWith("//"))
  .join("\n");

/** The `user_roles` query block that feeds the finance gate. */
function roleQuery(): string {
  const index = code.indexOf('.from("user_roles")');
  assert(index > 0, "the handler must read the canonical user_roles table");
  return code.slice(index, index + 500);
}

Deno.test("INV-TENANCY-002: only a TENANT-WIDE role row authorizes a tenant-wide record", () => {
  const query = roleQuery();
  assert(
    /\.is\(\s*["']organization_id["']\s*,\s*null\s*\)/.test(query),
    "bank_accounts has no organization_id, so a school-scoped role row must not " +
      'authorize it — the query must chain .is("organization_id", null)',
  );
  assert(
    /\.eq\(\s*["']tenant_id["']\s*,\s*tenantId\s*\)/.test(query),
    "the service-role client bypasses RLS: the tenant filter is mandatory",
  );
  assert(
    /\.eq\(\s*["']user_id["']\s*,\s*caller\.userId\s*\)/.test(query),
    "the role must belong to the JWT caller, never to a body-supplied id",
  );
});

Deno.test("the role's organization is not discarded before the check", () => {
  const query = roleQuery();
  const selected = /\.select\(\s*["']([^"']+)["']/.exec(query)?.[1] ?? "";
  const columns = selected.split(",").map((c) => c.trim());
  assert(columns.includes("role"), "the capability column must be read");
  assert(
    columns.includes("organization_id"),
    "a role query selecting `role` without `organization_id`, followed by a " +
      "tenant-only comparison, is the exact INV-TENANCY-002 falsifier",
  );
});

Deno.test("a failed role read is an outage (503), never a permission answer", () => {
  // supabase-js RESOLVES with { error }. Discarding it turned an outage into a
  // 403 the caller reads as "you are not allowed".
  assert(
    /const\s*\{\s*data:\s*callerRoles\s*,\s*error:\s*[A-Za-z]+\s*\}/.test(code),
    "the resolved { error } must be captured, not discarded",
  );
  assert(
    /callerRolesError[\s\S]{0,400}status:\s*503/.test(code),
    "a role-read failure must answer 503 so the caller can retry",
  );
});

Deno.test("the bank_accounts read is still tenant-scoped and still fails closed", () => {
  // The authorization change must not weaken what was already correct.
  const index = code.indexOf('.from("bank_accounts")');
  assert(index > 0, "the handler must read bank_accounts");
  const query = code.slice(index, index + 400);
  assert(
    /\.eq\(\s*["']tenant_id["']\s*,\s*tenantId\s*\)/.test(query),
    "the bank account lookup must remain tenant-scoped",
  );
  assertEquals(
    /bankIntegrationUnavailable\(\s*["']sync["']\s*\)/.test(code),
    true,
    "no fabricated sync state may be stamped: the provider contract is absent",
  );
});
