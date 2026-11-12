/**
 * Feature 36 lifecycle destinations for platform tenant screens.
 *
 * Subscription activation, trials, restriction and lift are separately
 * catalogued backend operations with their own intent, reason and audit fact.
 * The legacy tenant screens no longer write status or subscription rows; they
 * link to the lifecycle screens that call those operations.
 */
export function tenantLifecyclePath(tenantId: string): string {
  return `/platform-admin/tenants/${encodeURIComponent(tenantId)}/lifecycle`;
}

export function tenantRestrictionPath(tenantId: string): string {
  return `/platform-admin/tenants/${encodeURIComponent(tenantId)}/restriction`;
}
