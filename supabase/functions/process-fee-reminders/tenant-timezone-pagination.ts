import { fetchAllPaginatedRowsByIdBatches } from "../_shared/paginated-read.ts";

export const TENANT_TIMEZONE_ID_BATCH_SIZE = 100;
export const TENANT_TIMEZONE_PAGE_SIZE = 100;

export interface TenantTimeZoneRow {
  id: string;
  timezone: string;
}

type TenantTimeZonePage<T> = {
  data: T[] | null;
  error: unknown;
};

/**
 * Resolve every rule tenant without trusting either one PostgREST response cap
 * or one unbounded `.in(...)` URL (INV-TRUTH-004/INV-TRUTH-006).
 */
export function fetchAllTenantTimeZoneRows<T extends TenantTimeZoneRow>(
  tenantIds: readonly string[],
  loadPage: (
    batchIds: readonly string[],
    from: number,
    to: number,
  ) => PromiseLike<TenantTimeZonePage<T>>,
): Promise<T[]> {
  return fetchAllPaginatedRowsByIdBatches(
    tenantIds,
    loadPage,
    TENANT_TIMEZONE_ID_BATCH_SIZE,
    TENANT_TIMEZONE_PAGE_SIZE,
    "Fee-reminder tenant-timezone scan",
  );
}

/** Fail the run before dispatch if its dependency set is incomplete. */
export function requireTenantTimeZones(
  tenantIds: readonly string[],
  rows: readonly TenantTimeZoneRow[],
): Map<string, string> {
  const expectedIds = [...new Set(tenantIds)];
  const expected = new Set(expectedIds);
  const timeZones = new Map<string, string>();

  for (const row of rows) {
    const timeZone = typeof row.timezone === "string"
      ? row.timezone.trim()
      : "";
    if (!expected.has(row.id)) {
      throw new Error("Tenant-timezone scan returned an unexpected tenant");
    }
    if (timeZones.has(row.id)) {
      throw new Error("Tenant-timezone scan returned a duplicate tenant");
    }
    if (!timeZone) {
      throw new Error("Tenant timezone could not be resolved");
    }
    timeZones.set(row.id, timeZone);
  }

  if (expectedIds.some((id) => !timeZones.has(id))) {
    throw new Error("Tenant timezone dependency set is incomplete");
  }
  return timeZones;
}
