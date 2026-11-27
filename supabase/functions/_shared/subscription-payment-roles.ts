import { normalizeRole } from "./invitation-roles.ts";

/** Tenant-wide SaaS subscription collection capability. */
export const SUBSCRIPTION_COLLECTION_ROLES: ReadonlySet<string> = new Set([
  "owner",
  "admin",
  "finance",
  "bursar",
  "platform_admin",
]);

/**
 * Role rows must already be filtered to `organization_id IS NULL`: a
 * school-scoped grant cannot control the tenant-wide BrightPath subscription.
 */
export function hasSubscriptionCollectionRole(
  rows: ReadonlyArray<{ role?: unknown }> | null | undefined,
): boolean {
  return (rows ?? []).some((row) => {
    const normalized = typeof row?.role === "string"
      ? normalizeRole(row.role)
      : null;
    return normalized !== null && SUBSCRIPTION_COLLECTION_ROLES.has(normalized);
  });
}
