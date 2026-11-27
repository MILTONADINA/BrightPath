/**
 * Feature 06 (boarding) dormitory capabilities, held only through explicit
 * grant rows: BOARDING_PLACE / BOARDING_OCCUPANCY in
 * boarding_placement_assignments, WELFARE_READ / WELFARE_WRITE in
 * boarding_welfare_assignments. A role label never grants any of them
 * (INV-AUTHZ-001). No grant route exists and no grant row is seeded: deny by
 * default while OWNER-GRANT-001 is undecided.
 *
 * BOARDING_OCCUPANCY is the occupancy capability O-06-2 names as the only
 * authority to resolve a reconciliation item.
 */
export const BOARDING_DORMITORY_CAPABILITY = {
  PLACE: 'BOARDING_PLACE',
  OCCUPANCY: 'BOARDING_OCCUPANCY',
} as const;

export type BoardingDormitoryCapability =
  (typeof BOARDING_DORMITORY_CAPABILITY)[keyof typeof BOARDING_DORMITORY_CAPABILITY];

export const BOARDING_WELFARE_CAPABILITY = {
  READ: 'WELFARE_READ',
  WRITE: 'WELFARE_WRITE',
} as const;
