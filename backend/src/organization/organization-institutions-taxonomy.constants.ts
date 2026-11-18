import type { InstitutionTaxonomy } from '../common/graph-institution-model-policy-helper';

/**
 * O-62-1 (DECIDED): closed, versioned institution-type enum stored as taxonomy
 * data with an optional free-text local label. COLLEGE and POLYTECHNIC are
 * distinct. Authorization code never reads this value.
 */
export const INSTITUTION_TYPES = [
  'PRE_PRIMARY',
  'PRIMARY',
  'SECONDARY',
  'COLLEGE',
  'POLYTECHNIC',
  'TVET',
  'UNIVERSITY',
] as const;
export type InstitutionType = (typeof INSTITUTION_TYPES)[number];

/**
 * FR-021: in the draft FIRST_SCHOOL_PORTAL_V1 these classifications stay denied
 * at the server unless the signed profile admits the tier explicitly.
 */
export const RESTRICTED_INSTITUTION_TYPES: readonly InstitutionType[] = [
  'PRE_PRIMARY',
  'COLLEGE',
  'POLYTECHNIC',
  'TVET',
  'UNIVERSITY',
];

/**
 * Family label the D2 policy helper records for its audit trail. The helper's
 * INSTITUTION_TAXONOMY predates O-62-1; this mapping only feeds the audit
 * field and never decides access.
 */
export function taxonomyFamilyOf(type: InstitutionType): InstitutionTaxonomy {
  switch (type) {
    case 'COLLEGE':
      return 'college';
    case 'POLYTECHNIC':
      return 'polytechnic';
    case 'TVET':
      return 'tvet';
    case 'UNIVERSITY':
      return 'university';
    default:
      return 'school';
  }
}

/** The only organizations.type an institution may be created with (ADR-006). */
export const INSTITUTION_LEAF_TYPE = 'school';
/** The administrative container a leaf may sit under. */
export const GROUP_ROOT_TYPE = 'group';

export const INSTITUTION_TAXONOMY_MIGRATION =
  '20261110124526_62_institution_model_records.sql';

export const INSTITUTION_SETUP_SCHEMA = [
  'Institution taxonomy and policy versions',
  INSTITUTION_TAXONOMY_MIGRATION,
] as const;

/** Keyset page size bound (lists never exceed 100). */
export const MAX_PAGE = 100;
export const DEFAULT_PAGE = 25;
