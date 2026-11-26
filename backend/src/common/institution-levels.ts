/**
 * Closed institution-level vocabulary written into `schools.level` of a school
 * leaf (feature 62: type, level and accreditation are per-leaf taxonomy data;
 * ADR-006: one schools profile per leaf). The values mirror
 * apps/portal/src/lib/constants/institution-levels.ts exactly; the academic
 * school-model check reads this column with the same vocabulary. A writer that
 * receives no level leaves the column null, which fails closed.
 */
export const INSTITUTION_LEVELS = [
  'pre-primary',
  'primary',
  'junior-secondary',
  'secondary',
  'tvet',
  'tertiary',
  'university',
  'postgraduate',
] as const;

export type InstitutionLevel = (typeof INSTITUTION_LEVELS)[number];
