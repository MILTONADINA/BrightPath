/**
 * Capability vocabulary for tertiary housing (feature 06 FR-017; J088, J104)
 * and for private exam arrangements (feature 87 FR-019). The two never open
 * each other. A role title grants none of them.
 */
export const HOUSING_READ = 'tertiary.accommodation.read';
export const HOUSING_DRAFT = 'tertiary.accommodation.draft';
export const HOUSING_APPROVE = 'tertiary.accommodation.approve';

export const TERTIARY_ACCOMMODATION_CAPABILITIES = [
  HOUSING_READ,
  HOUSING_DRAFT,
  HOUSING_APPROVE,
] as const;

export type TertiaryAccommodationCapability =
  | (typeof TERTIARY_ACCOMMODATION_CAPABILITIES)[number]
  | typeof EXAM_READ
  | typeof EXAM_APPROVE;

export const EXAM_READ = 'exam.arrangements.read';
export const EXAM_APPROVE = 'exam.arrangements.approve';
