/**
 * Capability ids for the tenancy-lifecycle operations
 * (features/feature-36-tenancy-lifecycle.md, API Requirements).
 *
 * Grants are deny-by-default under OWNER-GRANT-001: no role label, role array
 * or hierarchy rank confers any of these. An operation gated by one refuses
 * until a grant source answers for the caller (TenancyLifecycleGrantPort in
 * backend/src/tenancy-lifecycle).
 */
export const TENANCY_LIFECYCLE_CAPABILITIES = [
  'tenant.restrict',
  'tenant.restrict.lift',
  'saas.activate',
  'saas.catalog.manage',
  'saas.catalog.approve',
  'saas.trial.start',
  'school.rename',
] as const;

export type TenancyLifecycleCapability =
  (typeof TENANCY_LIFECYCLE_CAPABILITIES)[number];
