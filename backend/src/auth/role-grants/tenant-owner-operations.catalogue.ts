/**
 * The tenant owner's operations that the capability projection may show
 * (feature 41 FR-009d). Closed list of the ids the owner guard itself checks;
 * `tenant.delete` is left out, its effect stays refused (feature 30 FR-048).
 * String literals only: scripts/generate-portal-capability-ids.mjs reads them.
 */
export const TENANT_OWNER_OPERATION_IDS: readonly string[] = Object.freeze([
  'school.archive',
  'school.create',
  'school.move',
  'school.rename',
  'staff.school.transfer',
  'tenant.cancel',
  'tenant.domain.claim',
  'tenant.lifecycle.read',
  'tenant.slug.claim',
]);
