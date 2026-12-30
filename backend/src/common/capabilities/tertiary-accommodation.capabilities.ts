/**
 * Capability vocabulary for tertiary hostels and hostel allocations
 * (feature 06 FR-014 to FR-018; J088, J104).
 *
 * A capability is deny-by-default: a role title or rank never grants it. Each
 * is held only through a named school grant of the school-capability
 * catalogue (PROVISIONAL, OWNER-GRANT-001). The accommodation charge is not listed: it is money, and needs the finance
 * capability `finance.invoice.issue`.
 */
export const TERTIARY_ACCOMMODATION_CAPABILITIES = [
  'tertiary.hostel.manage',
  'tertiary.hostel.view',
  'tertiary.hostel.allocate',
  'tertiary.hostel.residency',
] as const;

export type TertiaryAccommodationCapability =
  (typeof TERTIARY_ACCOMMODATION_CAPABILITIES)[number];
