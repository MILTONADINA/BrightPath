import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  computeAndPersistUsageSnapshot,
  type UsageSnapshotDependencies,
} from "./usage-snapshot.ts";

const okCount = (count: number) => Promise.resolve({ count, error: null });

function dependencies(
  overrides: Partial<UsageSnapshotDependencies> = {},
): UsageSnapshotDependencies {
  return {
    countStudents: () => okCount(125),
    countStaff: () => okCount(18),
    countUsers: () => okCount(143),
    persist: () => Promise.resolve({ id: "snapshot-1", error: null }),
    ...overrides,
  };
}

Deno.test("usage snapshot persists exact counts before reporting success", async () => {
  let persisted: Record<string, unknown> | null = null;
  const snapshot = await computeAndPersistUsageSnapshot(
    "tenant-1",
    dependencies({
      persist: (row) => {
        persisted = row;
        return Promise.resolve({ id: "snapshot-1", error: null });
      },
    }),
    new Date("2026-07-29T10:15:00.000Z"),
  );

  assertEquals(snapshot.students, 125);
  assertEquals(snapshot.staff, 18);
  assertEquals(snapshot.users, 143);
  assertEquals(persisted, {
    tenant_id: "tenant-1",
    snapshot_date: "2026-07-29",
    active_students: 125,
    active_staff: 18,
    updated_at: "2026-07-29T10:15:00.000Z",
  });
});

Deno.test("REGRESSION: snapshot_date follows the tenant billing day", async () => {
  let persisted: Record<string, unknown> | null = null;
  await computeAndPersistUsageSnapshot(
    "tenant-nairobi",
    dependencies({
      persist: (row) => {
        persisted = row;
        return Promise.resolve({ id: "snapshot-2", error: null });
      },
    }),
    new Date("2026-08-21T22:30:00.000Z"),
    "Africa/Nairobi",
  );
  assertEquals(persisted?.snapshot_date, "2026-08-22");
});

Deno.test("REGRESSION: handler checks the tenant timezone SELECT", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  // The tenants read now also carries the tenant's OWN plan limits (F1152:
  // the response used to hard-code 1000/100/50), so pin the columns rather
  // than the exact single-column string.
  assert(source.includes('.select("timezone, max_students, max_staff")'));
  assert(source.includes("if (tenantError || !tenant?.timezone)"));
  assert(
    /new Date\(\),\s*tenant\.timezone,\s*\{/.test(source),
    "the tenant timezone must be passed to the snapshot computation",
  );
});

Deno.test("a failed count read cannot be persisted as a false zero", async () => {
  let persistCalls = 0;
  await assertRejects(
    () =>
      computeAndPersistUsageSnapshot(
        "tenant-1",
        dependencies({
          countStudents: () =>
            Promise.resolve({
              count: null,
              error: { message: "students query timed out" },
            }),
          persist: () => {
            persistCalls += 1;
            return Promise.resolve({ id: "snapshot-1", error: null });
          },
        }),
      ),
    Error,
    "students count failed",
  );
  assertEquals(persistCalls, 0);
});

Deno.test("a failed snapshot write rejects instead of returning success", async () => {
  await assertRejects(
    () =>
      computeAndPersistUsageSnapshot(
        "tenant-1",
        dependencies({
          persist: () =>
            Promise.resolve({
              id: null,
              error: { message: "snapshot upsert failed" },
            }),
        }),
      ),
    Error,
    "snapshot upsert failed",
  );
});

Deno.test("a zero-row snapshot write rejects instead of returning success", async () => {
  await assertRejects(
    () =>
      computeAndPersistUsageSnapshot(
        "tenant-1",
        dependencies({
          persist: () => Promise.resolve({ id: null, error: null }),
        }),
      ),
    Error,
    "write returned no snapshot row",
  );
});

Deno.test("real zero usage remains a valid persisted snapshot", async () => {
  const snapshot = await computeAndPersistUsageSnapshot(
    "tenant-1",
    dependencies({
      countStudents: () => okCount(0),
      countStaff: () => okCount(0),
      countUsers: () => okCount(0),
    }),
  );

  assertEquals(snapshot.students, 0);
  assertEquals(snapshot.staff, 0);
  assertEquals(snapshot.users, 0);
});
