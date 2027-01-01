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
  // FR-018b cancellation terms: draft, and publish by another person.
  'saas.cancellation_terms.draft',
  'saas.cancellation_terms.publish',
  'saas.trial.start',
  'school.rename',
  // J111 feature catalogue: draft, and publish by another person.
  'saas.feature_catalog.draft',
  'saas.feature_catalog.publish',
  'saas.price_catalog.draft',
  'saas.price_catalog.publish',
  // FR-004 retained paths and FR-005 custody exceptions (deny-all ports by default).
  'revocation.retained.reconciliation',
  'revocation.retained.containment',
  'revocation.retained.dispute_correction',
  'revocation.retained.safety',
  'revocation.retained.legal_rights',
  'revocation.retained.recovery',
  'revocation.custody.export',
  'revocation.custody.purge',
  // FR-010 suspend and lift (one capability per the API row), FR-018, US-36.3.
  'saas.suspend',
  'tenant.cancel',
  'tenant.lifecycle.read',
  // FR-015 school move, FR-017 staff transfer between sibling schools.
  'school.move',
  'staff.school.transfer',
  // FR-014 atomic leaf/profile create (group owner), FR-013 archive (leaf scope).
  'school.create',
  'school.archive',
  // FR-024 slug claims, FR-021 domain claims, FR-019 deletion plans.
  'tenant.slug.claim',
  'tenant.domain.claim',
  'tenant.delete',
] as const;

export type TenancyLifecycleCapability =
  (typeof TENANCY_LIFECYCLE_CAPABILITIES)[number];
