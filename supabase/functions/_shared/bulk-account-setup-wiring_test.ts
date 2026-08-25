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
    source.includes("completeProvisioningWithDelivery"),
    "bulk-create must require recovery-link delivery; an optional email branch strands accounts with discarded passwords",
  );

  const delivery = source.indexOf("await completeProvisioningWithDelivery");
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

Deno.test("staff import delegates setup delivery and compensation to the backend saga", async () => {
  const source = await read("bulk-import-execute");
  const staff = functionBody(
    source,
    "async function importStaff(",
    "async function importParent(",
  );
  assert(
    staff.includes('"staff"') && staff.includes("invokeCanonicalProvisioning"),
    "staff must invoke the canonical backend provisioning saga",
  );
  assert(!staff.includes("auth.admin.createUser"));
  assert(!/\.from\(\s*['"]staff['"]\s*\)\.insert/.test(staff));
});

Deno.test("parent import delegates setup delivery and compensation to the backend saga", async () => {
  const source = await read("bulk-import-execute");
  const parent = functionBody(
    source,
    "async function importParent(",
    "function generateAdmissionNumber(",
  );
  assert(
    parent.includes('"guardians/import-link"') &&
      parent.includes("invokeCanonicalProvisioning"),
    "parent must invoke the canonical backend provisioning saga",
  );
  assert(!parent.includes("auth.admin.createUser"));
  assert(
    !/\.from\(\s*['"](?:guardians|user_roles)['"]\s*\)\.insert/.test(parent),
  );
});

Deno.test("the canonical backend keeps ambiguous setup as a durable outbox", async () => {
  const helper = await Deno.readTextFile(
    new URL(
      "../../../backend/src/common/provisioning-saga.helper.ts",
      import.meta.url,
    ),
  );
  const reconciler = await Deno.readTextFile(
    new URL(
      "../../../backend/src/queues/provisioning-attempt-reconciliation.helper.ts",
      import.meta.url,
    ),
  );
  assert(
    helper.includes(
      "await transition(prisma, saga, 'setup_in_doubt', accountPatch)",
    ),
  );
  assert(helper.includes("provisioning_status: 'pending_reconciliation'"));
  assert(
    reconciler.includes("`account-setup:${metadata.auth_user_id}`"),
  );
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
    source.includes("resolveProvisioningPrincipal(req)"),
    "the caller JWT must be verified by the shared provisioning-principal resolver before the service client is created",
  );
});
