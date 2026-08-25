// F1147 — bulk imports must not stamp rows with an arbitrary organization.
//
// PRE-FIX SOURCE (bulk-import-execute/index.ts:510, now deleted):
//   .from("organizations").select("id").eq("tenant_id", tenantId)
//     .order("created_at", { ascending: true }).limit(1).maybeSingle()
// Every imported student/staff row was filed under the tenant's OLDEST
// organization no matter which school the caller was importing for, and the
// caller's own organization scope was never consulted (the caller-role query did
// not even select organization_id).
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/bulk-import-execute/organization-scope_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  callerOrganizationScope,
  decideImportOrganization,
  importOrganizationOptions,
  ORGANIZATION_REQUIRED_CODE,
  readRequestedOrganizationId,
  resolveImportOrganization,
  TENANT_ORGANIZATION_SCAN_LIMIT,
} from "./organization-scope.ts";

// Distinctly tagged fixtures: a value taken from the wrong source can never
// coincidentally match the expected one.
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const ORG_A = "0a000000-0000-4000-8000-00000000000a"; // OLDEST — the pre-fix pick
const ORG_B = "0b000000-0000-4000-8000-00000000000b";
const ORG_C = "0c000000-0000-4000-8000-00000000000c";
const FOREIGN_ORG = "0f000000-0000-4000-8000-00000000000f";

interface FakeOrganization {
  id: string;
  tenant_id: string;
  is_active?: boolean | null;
  created_at: string;
}

// Insertion order is deliberately oldest-first so a regression that re-picks
// "the first organization" resolves ORG_A and fails the assertions below.
const ORG_A_ROW: FakeOrganization = {
  id: ORG_A,
  tenant_id: TENANT,
  is_active: true,
  created_at: "2020-01-01T00:00:00Z",
};
const ORG_B_ROW: FakeOrganization = {
  id: ORG_B,
  tenant_id: TENANT,
  is_active: true,
  created_at: "2024-06-01T00:00:00Z",
};
const ORG_C_ROW: FakeOrganization = {
  id: ORG_C,
  tenant_id: TENANT,
  is_active: false,
  created_at: "2025-01-01T00:00:00Z",
};
const FOREIGN_ORG_ROW: FakeOrganization = {
  id: FOREIGN_ORG,
  tenant_id: OTHER_TENANT,
  is_active: true,
  created_at: "2019-01-01T00:00:00Z",
};

interface RecordedQuery {
  table: string;
  kind: "list" | "single";
  filters: Record<string, unknown>;
  limit?: number;
}

function fakeClient(
  organizations: FakeOrganization[],
  options: { readError?: { message: string } } = {},
) {
  const queries: RecordedQuery[] = [];
  const project = (row: FakeOrganization) => ({
    id: row.id,
    is_active: row.is_active,
  });
  const matches = (row: FakeOrganization, filters: Record<string, unknown>) =>
    Object.entries(filters).every(([column, value]) =>
      String((row as unknown as Record<string, unknown>)[column])
        .toLowerCase() ===
        String(value).toLowerCase()
    );

  const client = {
    from(table: string) {
      const filters: Record<string, unknown> = {};
      // deno-lint-ignore no-explicit-any
      const query: any = {
        select(_columns: string) {
          return query;
        },
        eq(column: string, value: unknown) {
          filters[column] = value;
          return query;
        },
        order() {
          throw new Error(
            "the import organization must NEVER be chosen by creation order",
          );
        },
        limit(count: number) {
          queries.push({
            table,
            kind: "list",
            filters: { ...filters },
            limit: count,
          });
          if (options.readError) {
            return Promise.resolve({ data: null, error: options.readError });
          }
          return Promise.resolve({
            data: organizations.filter((row) => matches(row, filters))
              .slice(0, count).map(project),
            error: null,
          });
        },
        maybeSingle() {
          queries.push({ table, kind: "single", filters: { ...filters } });
          if (options.readError) {
            return Promise.resolve({ data: null, error: options.readError });
          }
          const row = organizations.find((candidate) =>
            matches(candidate, filters)
          );
          return Promise.resolve({
            data: row ? project(row) : null,
            error: null,
          });
        },
      };
      return query;
    },
  };
  return { client, queries };
}

const TENANT_WIDE_ADMIN = [{ role: "admin", organization_id: null }];
const ORG_B_ADMIN = [{ role: "admin", organization_id: ORG_B }];

Deno.test("organization picker options preserve the same caller scope as execution", () => {
  const rows = [
    { id: ORG_A, name: "School A", is_active: true },
    { id: ORG_B, name: "School B", is_active: true },
    { id: ORG_C, name: "Inactive", is_active: false },
  ];
  assertEquals(importOrganizationOptions(rows, TENANT_WIDE_ADMIN), [
    { id: ORG_A, name: "School A" },
    { id: ORG_B, name: "School B" },
  ]);
  assertEquals(importOrganizationOptions(rows, ORG_B_ADMIN), [
    { id: ORG_B, name: "School B" },
  ]);
});

// ---------------------------------------------------------------------------
// REGRESSION — each of these passes with the pre-fix "oldest organization" pick
// only by returning ORG_A / succeeding, which is exactly what is asserted away.
// ---------------------------------------------------------------------------

Deno.test("REGRESSION: a multi-organization tenant is never silently resolved", async () => {
  const { client, queries } = fakeClient([ORG_A_ROW, ORG_B_ROW]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: null,
    callerRoles: TENANT_WIDE_ADMIN,
  });

  assertEquals(resolution.ok, false);
  assert(!resolution.ok);
  assertEquals(resolution.status, 400);
  assertEquals(resolution.code, ORGANIZATION_REQUIRED_CODE);
  // The pre-fix code answered ORG_A here; nothing may leak an id at all.
  assert(
    !JSON.stringify(resolution).includes(ORG_A),
    "an ambiguous import must not resolve the oldest organization",
  );
  assert(queries.length > 0, "the tenant organizations must actually be read");
  assertEquals(queries[0].filters.tenant_id, TENANT);
  assertEquals(queries[0].limit, TENANT_ORGANIZATION_SCAN_LIMIT);
});

Deno.test("REGRESSION: an organization-B admin cannot target organization A", async () => {
  const { client, queries } = fakeClient([ORG_A_ROW, ORG_B_ROW]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: ORG_A,
    callerRoles: ORG_B_ADMIN,
  });

  assert(!resolution.ok);
  assertEquals(resolution.status, 403);
  assertEquals(
    resolution.error,
    "Not permitted to import into this organization",
  );
  assert(queries.length > 0, "the requested organization must be looked up");
});

Deno.test("REGRESSION: an organization-B admin importing with no target resolves B, not the oldest A", async () => {
  const { client } = fakeClient([ORG_A_ROW, ORG_B_ROW]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: null,
    callerRoles: ORG_B_ADMIN,
  });

  assert(
    resolution.ok,
    `expected a resolution, got ${JSON.stringify(resolution)}`,
  );
  assertEquals(resolution.organizationId, ORG_B);
});

Deno.test("REGRESSION: another tenant's organization id can never be targeted", async () => {
  const { client, queries } = fakeClient([ORG_A_ROW, FOREIGN_ORG_ROW]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: FOREIGN_ORG,
    callerRoles: TENANT_WIDE_ADMIN,
  });

  assert(!resolution.ok);
  assertEquals(resolution.status, 403);
  assert(queries.length > 0, "the lookup must have run");
  // The lookup itself is tenant-scoped — the service-role client bypasses RLS,
  // so this filter is the only isolation there is.
  assertEquals(queries[0].filters.tenant_id, TENANT);
  assertEquals(queries[0].filters.id, FOREIGN_ORG);
});

Deno.test("REGRESSION: an inactive organization is refused instead of imported into", async () => {
  const { client } = fakeClient([ORG_A_ROW, ORG_C_ROW]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: ORG_C,
    callerRoles: TENANT_WIDE_ADMIN,
  });

  assert(!resolution.ok);
  assertEquals(resolution.status, 400);
  assertEquals(resolution.error, "Target organization is inactive");
});

Deno.test("REGRESSION: an inactive-only tenant is not resolved to that organization", async () => {
  const { client } = fakeClient([ORG_C_ROW]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: null,
    callerRoles: TENANT_WIDE_ADMIN,
  });

  assert(!resolution.ok);
  assertEquals(resolution.status, 400);
  assertEquals(
    resolution.error,
    "No active organization is in scope for this caller",
  );
});

Deno.test("a failed organization read is raised, never rendered as a refusal", async () => {
  const { client } = fakeClient([ORG_A_ROW], {
    readError: { message: "connection reset by peer" },
  });

  await assertRejects(
    () =>
      resolveImportOrganization(client, {
        tenantId: TENANT,
        requestedOrganizationId: null,
        callerRoles: TENANT_WIDE_ADMIN,
      }),
    Error,
    "connection reset by peer",
  );

  await assertRejects(
    () =>
      resolveImportOrganization(client, {
        tenantId: TENANT,
        requestedOrganizationId: ORG_A,
        callerRoles: TENANT_WIDE_ADMIN,
      }),
    Error,
    "connection reset by peer",
  );
});

Deno.test("a malformed organizationId is a 400 and never reaches PostgREST", async () => {
  const { client, queries } = fakeClient([ORG_A_ROW]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: "school-b",
    callerRoles: TENANT_WIDE_ADMIN,
  });

  assert(!resolution.ok);
  assertEquals(resolution.status, 400);
  assertEquals(resolution.error, "organizationId must be a valid UUID");
  assertEquals(queries, []);
});

// ---------------------------------------------------------------------------
// PRESERVATION — the legitimate import paths must keep working
// ---------------------------------------------------------------------------

Deno.test("PRESERVATION: a single-organization tenant still imports with no organizationId", async () => {
  const { client } = fakeClient([ORG_B_ROW]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: null,
    callerRoles: TENANT_WIDE_ADMIN,
  });

  assert(
    resolution.ok,
    `expected a resolution, got ${JSON.stringify(resolution)}`,
  );
  assertEquals(resolution.organizationId, ORG_B);
});

Deno.test("PRESERVATION: a tenant-wide administrator may target any active organization in the tenant", async () => {
  const { client } = fakeClient([ORG_A_ROW, ORG_B_ROW, ORG_C_ROW]);

  for (const target of [ORG_A, ORG_B]) {
    const resolution = await resolveImportOrganization(client, {
      tenantId: TENANT,
      requestedOrganizationId: target,
      callerRoles: TENANT_WIDE_ADMIN,
    });
    assert(
      resolution.ok,
      `tenant-wide admin must reach ${target}, got ${
        JSON.stringify(resolution)
      }`,
    );
    assertEquals(resolution.organizationId, target);
  }
});

Deno.test("PRESERVATION: an organization-scoped admin may target their own organization", async () => {
  const { client } = fakeClient([ORG_A_ROW, ORG_B_ROW]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: ORG_B,
    callerRoles: ORG_B_ADMIN,
  });

  assert(
    resolution.ok,
    `expected a resolution, got ${JSON.stringify(resolution)}`,
  );
  assertEquals(resolution.organizationId, ORG_B);
});

Deno.test("PRESERVATION: is_active null (column default true) is still importable", async () => {
  const legacyOrg: FakeOrganization = {
    id: ORG_B,
    tenant_id: TENANT,
    is_active: null,
    created_at: "2021-01-01T00:00:00Z",
  };
  const { client } = fakeClient([legacyOrg]);

  const derived = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: null,
    callerRoles: TENANT_WIDE_ADMIN,
  });
  assert(
    derived.ok,
    `null is_active must not be treated as inactive: ${
      JSON.stringify(derived)
    }`,
  );
  assertEquals(derived.organizationId, ORG_B);

  const requestedResolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: ORG_B,
    callerRoles: TENANT_WIDE_ADMIN,
  });
  assert(requestedResolution.ok, JSON.stringify(requestedResolution));
  assertEquals(requestedResolution.organizationId, ORG_B);
});

Deno.test("PRESERVATION: an upper-cased organizationId still matches its stored row", async () => {
  const { client } = fakeClient([ORG_A_ROW, ORG_B_ROW]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: ORG_B.toUpperCase(),
    callerRoles: ORG_B_ADMIN,
  });

  assert(
    resolution.ok,
    `expected a resolution, got ${JSON.stringify(resolution)}`,
  );
  // The canonical stored id is what gets stamped on the rows.
  assertEquals(resolution.organizationId, ORG_B);
});

Deno.test("PRESERVATION: a tenant with no organization keeps its existing 400 shape", async () => {
  const { client } = fakeClient([FOREIGN_ORG_ROW]);

  const resolution = await resolveImportOrganization(client, {
    tenantId: TENANT,
    requestedOrganizationId: null,
    callerRoles: TENANT_WIDE_ADMIN,
  });

  assert(!resolution.ok);
  assertEquals(resolution.status, 400);
  assertEquals(resolution.error, "No organization for tenant");
  assertEquals(resolution.code, undefined);
});

// ---------------------------------------------------------------------------
// Pure units
// ---------------------------------------------------------------------------

Deno.test("callerOrganizationScope keeps capability and organization on one row", () => {
  const scope = callerOrganizationScope([
    { role: "admin", organization_id: ORG_B },
    { role: "teacher", organization_id: ORG_B },
    { role: "teacher", organization_id: ORG_C },
  ]);
  assertEquals(scope.tenantWide, false);
  assertEquals(scope.organizationIds, [ORG_B]);

  const unrelatedWide = callerOrganizationScope([
    { role: "admin", organization_id: ORG_B },
    { role: "student", organization_id: null },
  ]);
  assertEquals(unrelatedWide, { tenantWide: false, organizationIds: [ORG_B] });

  const wide = callerOrganizationScope([
    { role: "owner", organization_id: null },
    { role: "admin", organization_id: ORG_B },
  ]);
  assertEquals(wide.tenantWide, true);
  assertEquals(wide.organizationIds, [ORG_B]);
});

Deno.test("readRequestedOrganizationId accepts the portal and legacy envelopes", () => {
  assertEquals(readRequestedOrganizationId({ organizationId: ORG_B }), ORG_B);
  assertEquals(readRequestedOrganizationId({ organization_id: ORG_C }), ORG_C);
  assertEquals(
    readRequestedOrganizationId({ options: { organization_id: ORG_A } }),
    ORG_A,
  );
  assertEquals(readRequestedOrganizationId({ entityType: "students" }), null);
  assertEquals(readRequestedOrganizationId({ organizationId: "   " }), null);
});

Deno.test("decideImportOrganization refuses a scope-less caller rather than guessing", () => {
  const resolution = decideImportOrganization({
    requestedOrganizationId: null,
    requestedOrganization: null,
    tenantOrganizations: [{ id: ORG_A, is_active: true }, {
      id: ORG_B,
      is_active: true,
    }],
    callerRoles: [{ role: "admin", organization_id: ORG_C }],
  });
  assert(!resolution.ok);
  assertEquals(resolution.status, 400);
  assertEquals(
    resolution.error,
    "No active organization is in scope for this caller",
  );
});
