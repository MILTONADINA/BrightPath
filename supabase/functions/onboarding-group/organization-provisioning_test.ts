import {
  assert,
  assertEquals,
  assertNotEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  deriveGroupOrganizationId,
  groupOrganizationOperationId,
  provisionGroupOrganization,
} from "./organization-provisioning.ts";

type OrganizationRow = Record<string, unknown> & { id: string };

function fakeDb(options: {
  loseFirstInsertResponse?: boolean;
  insertError?: { message: string };
  recoveryError?: { message: string };
} = {}) {
  const rows = new Map<string, OrganizationRow>();
  const insertPayloads: OrganizationRow[] = [];
  let insertResponses = 0;
  const db = {
    from(table: string) {
      assertEquals(table, "organizations");
      return {
        insert(row: OrganizationRow) {
          insertPayloads.push({ ...row });
          return {
            select(_columns: string) {
              return {
                single() {
                  insertResponses += 1;
                  if (options.insertError) {
                    return Promise.resolve({
                      data: null,
                      error: options.insertError,
                    });
                  }
                  if (rows.has(row.id)) {
                    return Promise.resolve({
                      data: null,
                      error: { code: "23505", message: "duplicate key" },
                    });
                  }
                  rows.set(row.id, { ...row });
                  if (
                    options.loseFirstInsertResponse && insertResponses === 1
                  ) {
                    return Promise.resolve({
                      data: null,
                      error: { message: "connection lost after commit" },
                    });
                  }
                  return Promise.resolve({
                    data: { id: row.id },
                    error: null,
                  });
                },
              };
            },
          };
        },
        select(_columns: string) {
          const filters: Record<string, unknown> = {};
          const query = {
            eq(column: string, value: unknown) {
              filters[column] = value;
              return query;
            },
            maybeSingle() {
              if (options.recoveryError) {
                return Promise.resolve({
                  data: null,
                  error: options.recoveryError,
                });
              }
              const row = [...rows.values()].find((candidate) =>
                Object.entries(filters).every(([column, value]) =>
                  candidate[column] === value
                )
              );
              return Promise.resolve({
                data: row ? { ...row } : null,
                error: null,
              });
            },
          };
          return query;
        },
      };
    },
  };
  return { db, rows, insertPayloads };
}

const CONTEXT = {
  tenantId: "11111111-1111-1111-1111-111111111111",
  userId: "22222222-2222-2222-2222-222222222222",
};
const INPUT = {
  name: "  East Africa Schools Group  ",
  billing_email: "BILLING@Example.ORG",
  billing_phone: " +254 700 000 001 ",
  currency: "kes",
  region: " Nairobi  County ",
  operation_id: "create-group-op-001",
};

Deno.test("first organization creation persists normalized content once", async () => {
  const fake = fakeDb();

  const result = await provisionGroupOrganization(fake.db, CONTEXT, INPUT);

  assertEquals(result.replayed, false);
  assertEquals(fake.rows.size, 1);
  assertEquals(result.id, [...fake.rows.keys()][0]);
  assertEquals(fake.insertPayloads.length, 1);
  assertEquals(fake.insertPayloads[0].name, "East Africa Schools Group");
  assertEquals(fake.insertPayloads[0].tenant_id, CONTEXT.tenantId);
  assertEquals(fake.insertPayloads[0].type, "group");
  assertEquals(fake.insertPayloads[0].settings, {
    country_code: "KE",
    currency: "KES",
    region: "Nairobi County",
    billing_email: "billing@example.org",
    billing_phone: "+254 700 000 001",
    onboarding_operation_id: "create-group-op-001",
    onboarding_payload_sha256: (fake.insertPayloads[0].settings as Record<
      string,
      unknown
    >).onboarding_payload_sha256,
  });
  assertEquals(
    Object.keys(fake.insertPayloads[0].settings as Record<string, unknown>)
      .length,
    7,
  );
});

Deno.test("retry after a lost HTTP response returns the exact committed organization", async () => {
  const fake = fakeDb();
  const first = await provisionGroupOrganization(fake.db, CONTEXT, INPUT);
  const retry = await provisionGroupOrganization(fake.db, CONTEXT, INPUT);

  assertEquals(first, { id: first.id, replayed: false });
  assertEquals(retry, { id: first.id, replayed: true });
  assertEquals(fake.rows.size, 1);
  assertEquals(fake.insertPayloads.length, 2);
  assertEquals([...fake.rows.values()].map((row) => row.id), [first.id]);
});

Deno.test("a committed insert with a lost database response is recovered immediately", async () => {
  const fake = fakeDb({ loseFirstInsertResponse: true });

  const result = await provisionGroupOrganization(fake.db, CONTEXT, INPUT);

  assertEquals(result.replayed, true);
  assertEquals(fake.rows.size, 1);
  assertEquals([...fake.rows.keys()], [result.id]);
  assertEquals(fake.insertPayloads.length, 1);
});

Deno.test("parallel retries produce one row and one stable response identity", async () => {
  const fake = fakeDb();
  const results = await Promise.all([
    provisionGroupOrganization(fake.db, CONTEXT, INPUT),
    provisionGroupOrganization(fake.db, CONTEXT, INPUT),
    provisionGroupOrganization(fake.db, CONTEXT, INPUT),
  ]);

  assertEquals(fake.rows.size, 1);
  assertEquals(new Set(results.map((result) => result.id)).size, 1);
  assertEquals(results.filter((result) => !result.replayed).length, 1);
  assertEquals(results.filter((result) => result.replayed).length, 2);
  assertEquals(fake.insertPayloads.length, 3);
});

Deno.test("different explicit operations preserve intentional identical organizations", async () => {
  const fake = fakeDb();
  const first = await provisionGroupOrganization(fake.db, CONTEXT, {
    ...INPUT,
    operation_id: "deliberate-org-one",
  });
  const second = await provisionGroupOrganization(fake.db, CONTEXT, {
    ...INPUT,
    operation_id: "deliberate-org-two",
  });

  assertNotEquals(first.id, second.id);
  assertEquals(first.replayed, false);
  assertEquals(second.replayed, false);
  assertEquals(fake.rows.size, 2);
  assertEquals([...fake.rows.values()].map((row) => row.name), [
    "East Africa Schools Group",
    "East Africa Schools Group",
  ]);
});

Deno.test("reusing an operation ID with changed content is rejected, not overwritten", async () => {
  const fake = fakeDb();
  const first = await provisionGroupOrganization(fake.db, CONTEXT, INPUT);

  await assertRejects(
    () =>
      provisionGroupOrganization(fake.db, CONTEXT, {
        ...INPUT,
        name: "Different Group",
      }),
    Error,
    "duplicate key",
  );
  assertEquals(fake.rows.size, 1);
  assertEquals(fake.rows.get(first.id)?.name, "East Africa Schools Group");
  assertEquals(fake.insertPayloads.length, 2);
});

Deno.test("legacy page requests get a stable per-owner operation identity", async () => {
  const operation = groupOrganizationOperationId(undefined, CONTEXT.userId);
  assertEquals(operation, `group-onboarding:${CONTEXT.userId}`);
  assertEquals(
    await deriveGroupOrganizationId(CONTEXT.tenantId, operation),
    await deriveGroupOrganizationId(CONTEXT.tenantId, operation),
  );
  assertNotEquals(
    await deriveGroupOrganizationId(CONTEXT.tenantId, operation),
    await deriveGroupOrganizationId(
      CONTEXT.tenantId,
      groupOrganizationOperationId(undefined, "different-owner"),
    ),
  );
});

Deno.test("database failure with no exact committed row remains an error", async () => {
  const fake = fakeDb({ insertError: { message: "database unavailable" } });

  await assertRejects(
    () => provisionGroupOrganization(fake.db, CONTEXT, INPUT),
    Error,
    "database unavailable",
  );
  assertEquals(fake.rows.size, 0);
  assertEquals(fake.insertPayloads.length, 1);
});

Deno.test("recovery read failures are surfaced and never reported as replay success", async () => {
  const fake = fakeDb({
    insertError: { message: "insert response unknown" },
    recoveryError: { message: "recovery unavailable" },
  });

  await assertRejects(
    () => provisionGroupOrganization(fake.db, CONTEXT, INPUT),
    Error,
    "recovery unavailable",
  );
  assertEquals(fake.rows.size, 0);
  assertEquals(fake.insertPayloads.length, 1);
});

Deno.test("serving create-org branch uses deterministic provisioning and returns replay state", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const branch = source.slice(
    source.indexOf('body.action === "create-org"'),
    source.indexOf('body.action === "add-schools"'),
  );
  assert(branch.includes("await provisionGroupOrganization("));
  assertEquals(
    branch.match(/\.from\("organizations"\)\.insert/g)?.length ?? 0,
    0,
  );
  assert(branch.includes("organization_id: org.id"));
  assert(branch.includes("replayed: org.replayed"));
});
