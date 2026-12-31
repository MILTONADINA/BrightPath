/**
 * Capability vocabulary for tertiary hostels and hostel allocations
 * (feature 06 FR-014 to FR-018; J088, J104).
 *
 * A capability is deny-by-default: a role title or rank never grants it. No
 * grant source exists yet, so every one of these is denied to everyone. The
 * accommodation charge is not listed: it is money, and needs the finance
 * capability `finance.invoice.issue`.
 */
export const TERTIARY_ACCOMMODATION_CAPABILITIES = [
  'tertiary.hostel.manage',
  'tertiary.hostel.view',
  'tertiary.hostel.allocate',
  'tertiary.hostel.residency',
] as const;

export type TertiaryAccommodationCapability =
  | (typeof TERTIARY_ACCOMMODATION_CAPABILITIES)[number]
  | typeof EXAM_READ
  | typeof EXAM_APPROVE;

export const EXAM_READ = 'tertiary.accommodation.read';
export const EXAM_APPROVE = 'tertiary.accommodation.approve';
