/**
 * Presentation-only role mirrors for the feature 88 staff screens.
 *
 * These lists decide only what the portal shows; the backend capability
 * grants (deny-by-default, OWNER-GRANT-001) and school scope are the
 * authority, and every action can still be refused by the server.
 * They mirror the route roles of the backend controllers
 * (tertiary-offering-publication, tertiary-lecturer-workload,
 * tertiary-section-allocation, tertiary-*-draft, tertiary-catalogue-publication)
 * and CATALOGUE_PUBLISHER_ROLES in university-catalogue-publication.helper.ts.
 */
export const OFFERING_STAFF_ROLES = [
  'admin',
  'vice_chancellor',
  'deputy_vice_chancellor',
  'registrar',
  'dean',
  'department_chair',
  'program_coordinator',
] as const;

export const CATALOGUE_EDITOR_ROLES = [
  'admin',
  'vice_chancellor',
  'deputy_vice_chancellor',
  'registrar',
] as const;

/** Publisher authority is distinct from draft-edit authority (FR-021). */
export const CATALOGUE_PUBLISHER_ROLES = [
  'admin',
  'vice_chancellor',
  'deputy_vice_chancellor',
] as const;
