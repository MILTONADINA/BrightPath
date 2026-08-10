// Regression test for R97-09. Both bulk provisioners created auth accounts
// with random passwords that were never returned or delivered. A staff/parent
// row must not be tallied as created unless a supported Supabase recovery link
// was delivered through the service-only invitation mailer. Link generation or
// delivery failure must compensate every row created for that auth account.
//
// Run:
//   deno test --no-lock --no-check --allow-read \
//     supabase/functions/_shared/bulk-account-setup-wiring_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const functionsDir = new URL("../", import.meta.url);

async function read(fn: string): Promise<string> {
  return await Deno.readTextFile(new URL(`${fn}/index.ts`, functionsDir));
}

function functionBody(
  source: string,
  startMarker: string,
  endMarker: string,
): string {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert(start >= 0 && end > start, `expected ${startMarker} function body`);
  return source.slice(start, end);
}

Deno.test("bulk-create cannot report success without setup-link delivery and rollback", async () => {
  const source = await read("bulk-create-users");
  assert(
    source.includes("deliverAccountSetupOrRollback"),
    "bulk-create must require recovery-link delivery; an optional email branch strands accounts with discarded passwords",
  );

  const delivery = source.indexOf("await deliverAccountSetupOrRollback");
  const success = source.indexOf("results.success.push", delivery);
  assert(
    delivery >= 0 && success > delivery,
    "setup delivery and its rollback must complete before the account is counted as success",
  );
  const block = source.slice(delivery, success);
  for (const resource of ["student", "role", "profile"]) {
    assert(
      new RegExp(`${resource}:`).test(block),
      `bulk-create setup failure rollback must include ${resource}`,
    );
  }
});

Deno.test("staff import cannot increment created without setup delivery and full rollback", async () => {
  const source = await read("bulk-import-execute");
  const staff = functionBody(
    source,
    "async function importStaff(",
    "async function importParent(",
  );
  const staffInsert = staff.search(/\.from\(\s*['"]staff['"]\s*\)\.insert/);
  const delivery = staff.indexOf("deliverAccountSetupOrRollback");
  assert(
    staffInsert >= 0 && delivery > staffInsert,
    "staff setup link must be delivered after provisioning and before importStaff can return success",
  );
  const rollback = staff.slice(delivery);
  for (const resource of ["staff", "publicUser", "role", "profile"]) {
    assert(
      new RegExp(`${resource}:\\s*true`).test(rollback),
      `staff setup failure rollback must include ${resource}`,
    );
  }
});

Deno.test("parent import cannot increment created without setup delivery and full rollback", async () => {
  const source = await read("bulk-import-execute");
  const parent = functionBody(
    source,
    "async function importParent(",
    "function generateAdmissionNumber(",
  );
  const roleInsert = parent.search(
    /\.from\(\s*['"]user_roles['"]\s*\)\.insert/,
  );
  const delivery = parent.indexOf("deliverAccountSetupOrRollback");
  assert(
    roleInsert >= 0 && delivery > roleInsert,
    "parent setup link must be delivered after provisioning and before importParent can return success",
  );
  const rollback = parent.slice(delivery);
  for (const resource of ["guardian", "publicUser", "role", "profile"]) {
    assert(
      new RegExp(`${resource}:\\s*true`).test(rollback),
      `parent setup failure rollback must include ${resource}`,
    );
  }
});

Deno.test("bulk import keeps Auth Admin calls on the service credential", async () => {
  const source = await read("bulk-import-execute");
  assert(
    !/global:\s*\{\s*headers:\s*\{\s*Authorization:\s*authHeader/.test(
      source,
    ),
    "a caller JWT in global headers overrides the service bearer and breaks createUser/generateLink admin calls",
  );
  assert(
    /auth\.getUser\(authHeader\.replace\(/.test(source),
    "the caller JWT must be passed only to getUser for verification",
  );
});
