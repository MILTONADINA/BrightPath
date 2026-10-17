import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { canProvisionRoleInOrganization } from "../_shared/scoped-provisioning-authz.ts";

const ORGANIZATION_A = "11111111-1111-4111-8111-111111111111";
const ORGANIZATION_B = "22222222-2222-4222-8222-222222222222";

Deno.test("bulk provisioning binds capability and organization to the same role row", () => {
  const roles = [
    { role: "admin", organization_id: ORGANIZATION_A },
    // Membership in B must not lend B scope to the provisioning role in A.
    { role: "teacher", organization_id: ORGANIZATION_B },
  ];

  assertEquals(
    canProvisionRoleInOrganization(roles, "student", ORGANIZATION_A).ok,
    true,
  );
  assertEquals(
    canProvisionRoleInOrganization(roles, "student", ORGANIZATION_B).ok,
    false,
  );
});

Deno.test("tenant-wide provisioning roles may target any organization", () => {
  const roles = [{ role: "admin", organization_id: null }];
  assertEquals(
    canProvisionRoleInOrganization(roles, "parent", ORGANIZATION_A).ok,
    true,
  );
  assertEquals(
    canProvisionRoleInOrganization(roles, "parent", ORGANIZATION_B).ok,
    true,
  );
  assertEquals(
    canProvisionRoleInOrganization(roles, "parent", null).ok,
    true,
  );
});

Deno.test("bulk-create uses the lifecycle principal, checks role scope, and stamps role scope", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );

  assert(
    source.includes('from "../_shared/provisioning-entitlement.ts"') &&
      source.includes("resolveProvisioningPrincipal(req)"),
    "the writer must enforce account/session/tenant/subscription lifecycle before effects",
  );

  // The shared principal proves tenant and profile status. This local lookup
  // retrieves only the canonical organization scope; profiles.school_id is
  // dropped in the applied schema and must never be selected.
  const profileSelect = source.match(
    /\.from\("profiles"\)\s*\n\s*\.select\("([^"]+)"\)/,
  );
  assert(profileSelect, "the caller profile must be selected by column");
  const selectedProfileColumns = profileSelect[1]
    .split(",")
    .map((column) => column.trim());
  assertEquals(selectedProfileColumns, ["organization_id"]);
  assertEquals(
    selectedProfileColumns.includes("school_id"),
    false,
    "profiles.school_id is dropped in the applied schema; selecting it 42703s the whole query",
  );
  assert(
    source.includes("if (profileError)"),
    "a failed profile SELECT must not become a missing profile",
  );
  assert(
    source.includes('.select("role, organization_id")') &&
      source.includes("if (callerRolesError)"),
    "the checked role read must include organization scope",
  );

  const roleInsertAt = source.search(
    /\.from\("user_roles"\)\s*\.insert\(\{/,
  );
  const roleInsert = source.slice(roleInsertAt, roleInsertAt + 500);
  assert(roleInsertAt >= 0, "the target role insert must exist");
  assert(
    roleInsert.includes("organization_id: targetOrganizationId"),
    "created roles must keep the authorized organization scope",
  );
  assert(
    source.includes("canProvisionRoleInOrganization("),
    "role capability and organization scope must be evaluated together",
  );
});
