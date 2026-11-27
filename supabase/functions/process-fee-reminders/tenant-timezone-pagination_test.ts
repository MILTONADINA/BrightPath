import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  fetchAllTenantTimeZoneRows,
  requireTenantTimeZones,
  TENANT_TIMEZONE_ID_BATCH_SIZE,
  TENANT_TIMEZONE_PAGE_SIZE,
} from "./tenant-timezone-pagination.ts";

Deno.test("tenant timezones are exhausted across bounded ID batches", async () => {
  const tenantIds = Array.from(
    { length: TENANT_TIMEZONE_ID_BATCH_SIZE * 2 + 5 },
    (_, index) => `tenant-${String(index).padStart(3, "0")}`,
  );
  const calls: Array<{ ids: readonly string[]; from: number; to: number }> = [];

  const rows = await fetchAllTenantTimeZoneRows(
    tenantIds,
    (batchIds, from, to) => {
      calls.push({ ids: [...batchIds], from, to });
      return {
        data: from === 0
          ? batchIds.map((id) => ({ id, timezone: "Africa/Nairobi" }))
          : [],
        error: null,
      };
    },
  );

  assertEquals(rows.length, tenantIds.length);
  assertEquals(rows.at(-1)?.id, tenantIds.at(-1));
  assertEquals(calls.map((call) => call.ids.length), [100, 100, 100, 100, 5]);
  assertEquals(
    calls.map((call) => [call.from, call.to]),
    [
      [0, TENANT_TIMEZONE_PAGE_SIZE - 1],
      [TENANT_TIMEZONE_PAGE_SIZE, TENANT_TIMEZONE_PAGE_SIZE * 2 - 1],
      [0, TENANT_TIMEZONE_PAGE_SIZE - 1],
      [TENANT_TIMEZONE_PAGE_SIZE, TENANT_TIMEZONE_PAGE_SIZE * 2 - 1],
      [0, TENANT_TIMEZONE_PAGE_SIZE - 1],
    ],
  );
});

Deno.test("tenant timezone dependencies fail closed before dispatch", async () => {
  await assertRejects(
    () =>
      Promise.resolve().then(() =>
        requireTenantTimeZones(
          ["tenant-a", "tenant-b"],
          [{ id: "tenant-a", timezone: "Africa/Accra" }],
        )
      ),
    Error,
    "dependency set is incomplete",
  );

  assertEquals(
    requireTenantTimeZones(
      ["tenant-a", "tenant-a"],
      [{ id: "tenant-a", timezone: " Africa/Accra " }],
    ).get("tenant-a"),
    "Africa/Accra",
  );
});
