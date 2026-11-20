/**
 * Feature 61 census catalogue (FR-005, O-61-1): versioned PLATFORM_CATALOGUE
 * reference data the full-platform census is checked against.
 *
 * - Countries: ISO 3166-1 alpha-2 codes of the 54 UN member states in Africa
 *   (decision O-61-1). An entity outside this list is added only by a
 *   recorded decision. No regulator fact is seeded.
 * - Institution types: the nine census types FR-005 names. Decision O-62-1
 *   lists a seven-value taxonomy enum (no JUNIOR_SECONDARY / POSTGRADUATE);
 *   the census keeps the nine FR-005 types because US-61.2 requires TVET and
 *   postgraduate as required cells. The mismatch is an open question, not a
 *   silent drop.
 *
 * These are census cells, never activation defaults (FR-008, CLAUDE.md rule 7).
 */

export const CENSUS_CATALOGUE_VERSION = 'full-platform-census-catalogue.v1';

export const AFRICAN_UN_MEMBER_COUNTRY_CODES = [
  'DZ',
  'AO',
  'BJ',
  'BW',
  'BF',
  'BI',
  'CV',
  'CM',
  'CF',
  'TD',
  'KM',
  'CG',
  'CD',
  'CI',
  'DJ',
  'EG',
  'GQ',
  'ER',
  'SZ',
  'ET',
  'GA',
  'GM',
  'GH',
  'GN',
  'GW',
  'KE',
  'LS',
  'LR',
  'LY',
  'MG',
  'MW',
  'ML',
  'MR',
  'MU',
  'MA',
  'MZ',
  'NA',
  'NE',
  'NG',
  'RW',
  'ST',
  'SN',
  'SC',
  'SL',
  'SO',
  'ZA',
  'SS',
  'SD',
  'TZ',
  'TG',
  'TN',
  'UG',
  'ZM',
  'ZW',
] as const;
export type CensusCountryCode =
  (typeof AFRICAN_UN_MEMBER_COUNTRY_CODES)[number];

export const CENSUS_INSTITUTION_TYPES = [
  'PRE_PRIMARY',
  'PRIMARY',
  'JUNIOR_SECONDARY',
  'SECONDARY',
  'COLLEGE',
  'POLYTECHNIC',
  'TVET',
  'UNIVERSITY',
  'POSTGRADUATE',
] as const;
export type CensusInstitutionType = (typeof CENSUS_INSTITUTION_TYPES)[number];

/** School levels served by the `/institution/*` controllers (FR-003). */
export const INSTITUTION_SCHOOL_LEVELS = [
  'PRE_PRIMARY',
  'PRIMARY',
  'JUNIOR_SECONDARY',
  'SECONDARY',
] as const;
export type InstitutionSchoolLevel = (typeof INSTITUTION_SCHOOL_LEVELS)[number];
