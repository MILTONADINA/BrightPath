/**
 * Feature 37 capabilities (spec Data Ownership & Isolation). Each is
 * independent: no role label implies another, and platform/global scope is a
 * closed control-plane class. Grants are deny-by-default until the grant
 * model is decided (OWNER-GRANT-001); the audit-search capabilities are today
 * carried by the route roles plus the service scope predicate, and no
 * report.view.* or support capability is granted to anyone.
 */
export const TENANT_ISOLATION_CAPABILITIES = {
  AUDIT_SEARCH_SCHOOL: 'audit.search.school',
  AUDIT_SEARCH_PLATFORM: 'audit.search.platform',
  /** Prefix; the full id is report.view.<projection>. */
  REPORT_VIEW_PREFIX: 'report.view.',
  /** Disabled in FIRST_SCHOOL_PORTAL_V1 (LB-06-F09); never granted. */
  SUPPORT_ACCESS_ELEVATE: 'support.access.elevate',
} as const;

export type TenantIsolationCapabilityState = 'ENABLED_BY_ROUTE_SCOPE' | 'UNGRANTED' | 'DISABLED';

export const TENANT_ISOLATION_CAPABILITY_STATE: Record<string, TenantIsolationCapabilityState> = {
  [TENANT_ISOLATION_CAPABILITIES.AUDIT_SEARCH_SCHOOL]: 'ENABLED_BY_ROUTE_SCOPE',
  [TENANT_ISOLATION_CAPABILITIES.AUDIT_SEARCH_PLATFORM]: 'ENABLED_BY_ROUTE_SCOPE',
  [TENANT_ISOLATION_CAPABILITIES.REPORT_VIEW_PREFIX]: 'UNGRANTED',
  [TENANT_ISOLATION_CAPABILITIES.SUPPORT_ACCESS_ELEVATE]: 'DISABLED',
};

export function reportViewCapability(projection: string): string {
  return `${TENANT_ISOLATION_CAPABILITIES.REPORT_VIEW_PREFIX}${projection}`;
}

/**
 * Deny-by-default grant lookup. Returns the report/support capabilities the
 * caller holds. No grant source exists yet (OWNER-GRANT-001), so it is empty
 * for every principal; a role label never produces a capability here.
 */
export function grantedTenantIsolationCapabilities(): string[] {
  return [];
}
