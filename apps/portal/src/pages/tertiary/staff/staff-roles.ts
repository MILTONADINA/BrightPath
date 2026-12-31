/**
 * Presentation-only role mirrors for the feature 88 staff screens.
 *
 * These lists decide only what the portal shows; the backend capability
 * grants (deny-by-default, OWNER-GRANT-001) and school scope are the
 * authority, and every action can still be refused by the server.
 * They mirror the route roles of tertiary-lecturer-workload and
 * tertiary-section-allocation.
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
