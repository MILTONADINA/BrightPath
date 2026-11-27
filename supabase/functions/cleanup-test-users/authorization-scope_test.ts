// Regression test for R97-31. This service-role function used to accept any
// non-empty bearer header, trusted a body tenantId (without using it), and ran
// unscoped deletes whose Supabase errors were ignored. A verified low-privilege
// tenant member must be denied; an authorized cleanup must only affect the
// caller's tenant and must never report success after a failed delete.
//
// Run:
//   bash scripts/test-edge-functions.sh \
//     supabase/functions/cleanup-test-users/authorization-scope_test.ts
//
// INV-SEC-037: the role gate and tenant scope pinned here are the checks the
// environment flag must never replace. The source-text assertions below are a
// structural backstop only; handler_test.ts is the behavioural proof of the
// role-lookup filters, the tenant-scoped deletes and the checked delete errors.
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { hasCleanupAdminRole } from "./authorization.ts";

async function readSource(): Promise<string> {
  return await Deno.readTextFile(new URL("./index.ts", import.meta.url));
}

function queryBlock(source: string, table: string): string {
  const match = new RegExp(`\\.from\\(\\s*['"]${table}['"]\\s*\\)`).exec(
    source,
  );
  assert(match?.index != null, `expected a ${table} query`);
  return source.slice(match.index, match.index + 500);
}

Deno.test("cleanup role gate denies verified low roles", () => {
  assert(!hasCleanupAdminRole([{ role: "teacher" }]));
  assert(!hasCleanupAdminRole([{ role: "student" }]));
  assert(!hasCleanupAdminRole([]));
  assert(
    !hasCleanupAdminRole([
      { role: "school_admin", organization_id: "school-a" },
    ]),
  );
  assert(hasCleanupAdminRole([{ role: "owner", organization_id: null }]));
});

Deno.test("cleanup cannot combine a privileged scoped role with another row's scope", () => {
  assert(
    !hasCleanupAdminRole([
      { role: "school_admin", organization_id: "school-a" },
      { role: "teacher", organization_id: null },
    ]),
  );
});

Deno.test("cleanup authenticates the JWT and tenant-scopes the admin role lookup", async () => {
  const source = await readSource();
  assert(
    source.includes("resolveCallerTenant(req)"),
    "must verify the JWT and derive tenant identity with resolveCallerTenant; bearer-header presence is not authentication",
  );

  const roles = queryBlock(source, "user_roles");
  assert(
    roles.includes('.select("role, organization_id")'),
    "the authorization read must retain the scope on the same role row",
  );
  assert(
    /\.eq\(\s*['"]user_id['"]\s*,\s*caller\.userId\s*\)/.test(roles),
    "admin role lookup must target the verified caller",
  );
  assert(
    /\.eq\(\s*['"]tenant_id['"]\s*,\s*tenantId\s*\)/.test(roles),
    "admin role lookup must be scoped to the verified caller's tenant",
  );
  const gate = source.indexOf("!hasCleanupAdminRole(callerRoles)");
  assert(gate >= 0, "the role gate must reject callers lacking an admin role");
  assert(
    /status:\s*403/.test(source.slice(gate, gate + 400)),
    "a verified low-privilege role must be denied with 403 by the role gate",
  );
});

Deno.test("cleanup ignores body tenant ids and tenant-scopes every delete", async () => {
  const source = await readSource();
  assert(
    /const\s+tenantId\s*=\s*caller\.tenantId/.test(source),
    "tenantId must come from the verified caller",
  );
  assert(
    !/\{[^}]*tenantId[^}]*\}\s*=\s*await\s+req\.json/.test(source),
    "must never derive or trust tenantId from the request body",
  );

  for (const table of ["students", "subjects"]) {
    assert(
      /\.eq\(\s*['"]tenant_id['"]\s*,\s*tenantId\s*\)/.test(
        queryBlock(source, table),
      ),
      `${table} delete must include tenant_id = verified caller tenant`,
    );
  }
});

Deno.test("cleanup checks both Supabase delete errors before reporting success", async () => {
  const source = await readSource();
  assert(
    /count:\s*studentsDeleted\s*,\s*error:\s*studentsError/.test(source) &&
      /if\s*\(studentsError\)/.test(source),
    "students delete error must be checked (supabase-js resolves with { error })",
  );
  assert(
    /count:\s*subjectsDeleted\s*,\s*error:\s*subjectsError/.test(source) &&
      /if\s*\(subjectsError\)/.test(source),
    "subjects delete error must be checked (supabase-js resolves with { error })",
  );

  const success = source.indexOf("success: true");
  const studentsCheck = source.indexOf("if (studentsError)");
  const subjectsCheck = source.indexOf("if (subjectsError)");
  assert(success >= 0 && studentsCheck >= 0 && subjectsCheck >= 0);
  assert(
    studentsCheck < success && subjectsCheck < success,
    "both delete errors must be handled before a success response",
  );
});
