// INV-TRUTH-004 — a capped, unordered organization scan MUST NOT be counted as
// the tenant's complete set.
//
// THE BUG: `resolveImportOrganization` read
//
//     .from("organizations").select("id, is_active")
//       .eq("tenant_id", tenantId).limit(50)
//
// with NO `.order()` (deliberately — routing an import by creation order is the
// bug this module was written to remove), and `decideImportOrganization` then
// counted the result to make two TERMINAL decisions:
//
//     candidates.length === 1 -> silently auto-select and stamp every imported
//                                student/staff row with that organization
//     candidates.length === 0 -> refuse the import outright
//
// PostgREST's row order without an ORDER BY is unspecified, so on a tenant with
// more than 50 organizations WHICH 50 come back is not stable. A tenant with 60
// organizations of which two are active and in scope could get a slice holding
// exactly one of them — a whole roster imported into the WRONG school, with no
// error anywhere — or holding neither, refusing a legitimate import.
//
// The fix reads ONE row past the set it can reason about, and when the read is
// truncated answers ORGANIZATION_REQUIRED: ask the caller to name the
// organization (always available to them) instead of guessing or denying.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/bulk-import-execute/organization-scan-truncation_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  decideImportOrganization,
  ORGANIZATION_REQUIRED_CODE,
  resolveImportOrganization,
  TENANT_ORGANIZATION_MAX_CANDIDATES,
  TENANT_ORGANIZATION_SCAN_LIMIT,
} from "./organization-scope.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const IN_SCOPE = "0b000000-0000-4000-8000-00000000000b";
const TENANT_WIDE_ADMIN = [{ role: "admin", organization_id: null }];

/** PostgREST-faithful: unordered, and `.limit(n)` really truncates. */
function fakeClient(organizations: Array<{ id: string; is_active?: boolean }>) {
  const limits: number[] = [];
  return {
    limits,
    client: {
      from(_table: string) {
        // deno-lint-ignore no-explicit-any
        const chain: any = {
          select: () => chain,
          eq: () => chain,
          limit(count: number) {
            limits.push(count);
            return Promise.resolve({
              data: organizations.slice(0, count),
              error: null,
            });
          },
          maybeSingle: () =>
            Promise.resolve({ data: organizations[0] ?? null, error: null }),
        };
        return chain;
      },
    },
  };
}

function inactiveOrganizations(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `0000000${i}-0000-4000-8000-00000000000${i % 10}`,
    is_active: false,
  }));
}

Deno.test("the scan asks for ONE row past the set it can reason about", () => {
  assertEquals(
    TENANT_ORGANIZATION_SCAN_LIMIT,
    TENANT_ORGANIZATION_MAX_CANDIDATES + 1,
    "without a probe row a truncated read is indistinguishable from a full one",
  );
});

Deno.test("INV-TRUTH-004: a truncated slice holding ONE active org does not auto-select", async () => {
  // 60 organizations; the unordered slice happens to contain exactly one active
  // one. Pre-fix: `candidates.length === 1` stamped the whole import with it.
  const organizations = [
    { id: IN_SCOPE, is_active: true },
    ...inactiveOrganizations(TENANT_ORGANIZATION_SCAN_LIMIT + 9),
  ];
  const { client, limits } = fakeClient(organizations);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: null,
    callerRoles: TENANT_WIDE_ADMIN,
  });

  assertEquals(limits, [TENANT_ORGANIZATION_SCAN_LIMIT]);
  assert(!resolution.ok, "a truncated read must not resolve an organization");
  assertEquals(resolution.status, 400);
  assertEquals(resolution.code, ORGANIZATION_REQUIRED_CODE);
  assert(
    !JSON.stringify(resolution).includes(IN_SCOPE),
    "an unprovable pick must not leak the id it would have chosen",
  );
});

Deno.test("INV-TRUTH-004: a truncated slice holding NO active org does not deny", async () => {
  // Same tenant, unluckier slice: pre-fix this answered "No active organization
  // is in scope for this caller" and refused a legitimate import.
  const { client } = fakeClient(
    inactiveOrganizations(TENANT_ORGANIZATION_SCAN_LIMIT + 10),
  );

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: null,
    callerRoles: TENANT_WIDE_ADMIN,
  });

  assert(!resolution.ok);
  assertEquals(resolution.code, ORGANIZATION_REQUIRED_CODE);
  assert(
    !resolution.error.includes("No active organization"),
    `a truncated read must not be reported as an empty one: ${resolution.error}`,
  );
});

Deno.test("PRESERVATION: a complete read still auto-selects the single active org", async () => {
  // The fix must not turn every single-school tenant into a 400.
  const { client } = fakeClient([
    { id: IN_SCOPE, is_active: true },
    ...inactiveOrganizations(3),
  ]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: null,
    callerRoles: TENANT_WIDE_ADMIN,
  });

  assertEquals(resolution, { ok: true, organizationId: IN_SCOPE });
});

Deno.test("PRESERVATION: a complete, genuinely empty tenant still says so", async () => {
  const { client } = fakeClient([]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: null,
    callerRoles: TENANT_WIDE_ADMIN,
  });

  assert(!resolution.ok);
  assertEquals(resolution.status, 400);
  assertEquals(resolution.error, "No organization for tenant");
});

Deno.test("the truncation flag is what decides, not the row count", () => {
  // Direct unit check on the pure decision: the same one-candidate input is
  // resolvable when complete and ambiguous when truncated.
  const input = {
    requestedOrganizationId: null,
    requestedOrganization: null,
    tenantOrganizations: [{ id: IN_SCOPE, is_active: true }],
    callerRoles: TENANT_WIDE_ADMIN,
  };

  assertEquals(decideImportOrganization(input), {
    ok: true,
    organizationId: IN_SCOPE,
  });

  const truncated = decideImportOrganization({
    ...input,
    tenantOrganizationsTruncated: true,
  });
  assert(!truncated.ok);
  assertEquals(truncated.code, ORGANIZATION_REQUIRED_CODE);
});
