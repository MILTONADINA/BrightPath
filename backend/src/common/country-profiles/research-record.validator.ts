/**
 * FR-001 (`BP-COUNTRY-RESEARCH-001`, `BP-COUNTRY-RESEARCH-AC-001`, US-11.1).
 *
 * Country assumptions stay falsifiable until representative evidence exists.
 * A research record must capture recruitment, setting, device, language and
 * limitations for its actual cohort; a generated persona, one urban anecdote
 * or a vendor blog never closes a requirement that claims continental (or any
 * multi-country) need.
 *
 * NON-ACTIVATING: research records are repository evidence validated in CI.
 * There is no write endpoint (spec, API Requirements). This module is a pure
 * decision function; its default answer is "not valid".
 */
import {
  asRecord,
  freezeReasons,
  isCatalogueCountryCode,
  isNonEmptyString,
  isNonEmptyStringList,
  isStringList,
  parseIsoInstant,
} from './evidence-shape.helper';

/** Source kinds that can never, alone, stand for a representative cohort. */
export const WEAK_RESEARCH_SOURCE_KINDS = [
  'GENERATED_PERSONA',
  'SINGLE_URBAN_ANECDOTE',
  'VENDOR_BLOG',
] as const;
export type WeakResearchSourceKind =
  (typeof WEAK_RESEARCH_SOURCE_KINDS)[number];

/**
 * Primary-research kinds that may carry a representative cohort when every
 * cohort field is present. The list is closed: an unknown kind is refused.
 */
export const REPRESENTATIVE_RESEARCH_SOURCE_KINDS = [
  'FIELD_OBSERVATION',
  'STRUCTURED_INTERVIEWS',
  'USABILITY_STUDY',
  'STRUCTURED_SURVEY',
  'DIARY_STUDY',
] as const;
export type RepresentativeResearchSourceKind =
  (typeof REPRESENTATIVE_RESEARCH_SOURCE_KINDS)[number];

export const RESEARCH_SOURCE_KINDS = [
  ...REPRESENTATIVE_RESEARCH_SOURCE_KINDS,
  ...WEAK_RESEARCH_SOURCE_KINDS,
] as const;
export type ResearchSourceKind = (typeof RESEARCH_SOURCE_KINDS)[number];

export function isResearchSourceKind(
  value: unknown,
): value is ResearchSourceKind {
  return (
    typeof value === 'string' &&
    (RESEARCH_SOURCE_KINDS as readonly string[]).includes(value)
  );
}

export function isWeakResearchSourceKind(
  value: unknown,
): value is WeakResearchSourceKind {
  return (
    typeof value === 'string' &&
    (WEAK_RESEARCH_SOURCE_KINDS as readonly string[]).includes(value)
  );
}

/** How wide a need the requirement that cites this record claims. */
export const RESEARCH_CLAIM_SCOPES = [
  'CONTINENTAL',
  'MULTI_COUNTRY',
  'SINGLE_COUNTRY',
] as const;
export type ResearchClaimScopeKind = (typeof RESEARCH_CLAIM_SCOPES)[number];

export function isResearchClaimScopeKind(
  value: unknown,
): value is ResearchClaimScopeKind {
  return (
    typeof value === 'string' &&
    (RESEARCH_CLAIM_SCOPES as readonly string[]).includes(value)
  );
}

export interface ResearchClaimScope {
  readonly scope: ResearchClaimScopeKind;
  /** Countries the claim names; ignored for CONTINENTAL. */
  readonly country_codes?: readonly string[];
}

export interface ResearchCohort {
  /** Named cohort, for example "rural public primary teachers, Kisumu". */
  readonly label: string;
  /** ISO 3166-1 alpha-2 codes of the countries the cohort was drawn from. */
  readonly country_codes: readonly string[];
}

export interface ResearchRecord {
  readonly cohort: ResearchCohort;
  readonly recruitment: string;
  readonly setting: string;
  readonly devices: readonly string[];
  readonly languages: readonly string[];
  readonly method: string;
  readonly limitations: readonly string[];
  /** Declared conflicts of interest; an explicit empty list means "none". */
  readonly conflicts: readonly string[];
  readonly approver: string;
  readonly dated_at: string;
  readonly source_kind: ResearchSourceKind;
}

export type ResearchRecordRefusal =
  | 'RECORD_NOT_AN_OBJECT'
  | 'CLAIM_SCOPE_INVALID'
  | 'COHORT_MISSING'
  | 'COHORT_COUNTRY_INVALID'
  | 'COHORT_DOES_NOT_COVER_CLAIMED_COUNTRY'
  | 'RECRUITMENT_MISSING'
  | 'SETTING_MISSING'
  | 'DEVICES_MISSING'
  | 'LANGUAGES_MISSING'
  | 'METHOD_MISSING'
  | 'LIMITATIONS_MISSING'
  | 'CONFLICTS_NOT_DECLARED'
  | 'APPROVER_MISSING'
  | 'DATED_AT_INVALID'
  | 'SOURCE_KIND_UNKNOWN'
  | 'WEAK_SOURCE_CANNOT_CLOSE_MULTI_COUNTRY_CLAIM'
  | 'WEAK_SOURCE_NOT_REPRESENTATIVE';

export interface ResearchRecordVerdict {
  readonly valid: boolean;
  readonly reasons: readonly ResearchRecordRefusal[];
}

function checkClaimScope(
  claimScope: unknown,
  reasons: ResearchRecordRefusal[],
): { scope: ResearchClaimScopeKind; countries: readonly string[] } | null {
  const claim = asRecord(claimScope);
  if (!claim || !isResearchClaimScopeKind(claim.scope)) {
    reasons.push('CLAIM_SCOPE_INVALID');
    return null;
  }
  if (claim.scope === 'CONTINENTAL') {
    return { scope: claim.scope, countries: [] };
  }
  const countries = claim.country_codes;
  const minimum = claim.scope === 'MULTI_COUNTRY' ? 2 : 1;
  if (
    !Array.isArray(countries) ||
    countries.length < minimum ||
    !countries.every((code) => isCatalogueCountryCode(code)) ||
    (claim.scope === 'SINGLE_COUNTRY' && countries.length !== 1)
  ) {
    reasons.push('CLAIM_SCOPE_INVALID');
    return null;
  }
  return { scope: claim.scope, countries: countries as readonly string[] };
}

function checkCohort(
  value: unknown,
  reasons: ResearchRecordRefusal[],
): readonly string[] | null {
  const cohort = asRecord(value);
  if (!cohort || !isNonEmptyString(cohort.label)) {
    reasons.push('COHORT_MISSING');
    return null;
  }
  const codes = cohort.country_codes;
  if (
    !Array.isArray(codes) ||
    codes.length === 0 ||
    !codes.every((code) => isCatalogueCountryCode(code))
  ) {
    reasons.push('COHORT_COUNTRY_INVALID');
    return null;
  }
  return codes as readonly string[];
}

/**
 * Decides whether `record` may stand as evidence for a requirement with the
 * given claim scope. Every refusal is reported (not just the first) so the
 * reviewer sees each missing cohort field at once.
 */
export function validateResearchRecord(
  record: unknown,
  claimScope: unknown,
): ResearchRecordVerdict {
  const reasons: ResearchRecordRefusal[] = [];
  const claim = checkClaimScope(claimScope, reasons);
  const input = asRecord(record);
  if (!input) {
    reasons.push('RECORD_NOT_AN_OBJECT');
    return Object.freeze({ valid: false, reasons: freezeReasons(reasons) });
  }

  const sourceKind = input.source_kind;
  if (!isResearchSourceKind(sourceKind)) {
    reasons.push('SOURCE_KIND_UNKNOWN');
  } else if (isWeakResearchSourceKind(sourceKind)) {
    // FR-001: never closes a continental or multi-country claim. Deny by
    // default for a single-country claim too: the spec names no case in which
    // a persona, anecdote or vendor blog is representative evidence.
    reasons.push(
      claim && claim.scope !== 'SINGLE_COUNTRY'
        ? 'WEAK_SOURCE_CANNOT_CLOSE_MULTI_COUNTRY_CLAIM'
        : 'WEAK_SOURCE_NOT_REPRESENTATIVE',
    );
  }

  const cohortCountries = checkCohort(input.cohort, reasons);
  if (claim && cohortCountries) {
    const covered = new Set(cohortCountries);
    if (!claim.countries.every((code) => covered.has(code))) {
      // The record speaks only for its actual cohort.
      reasons.push('COHORT_DOES_NOT_COVER_CLAIMED_COUNTRY');
    }
  }

  if (!isNonEmptyString(input.recruitment)) reasons.push('RECRUITMENT_MISSING');
  if (!isNonEmptyString(input.setting)) reasons.push('SETTING_MISSING');
  if (!isNonEmptyStringList(input.devices)) reasons.push('DEVICES_MISSING');
  if (!isNonEmptyStringList(input.languages)) reasons.push('LANGUAGES_MISSING');
  if (!isNonEmptyString(input.method)) reasons.push('METHOD_MISSING');
  if (!isNonEmptyStringList(input.limitations)) {
    reasons.push('LIMITATIONS_MISSING');
  }
  if (!isStringList(input.conflicts)) reasons.push('CONFLICTS_NOT_DECLARED');
  if (!isNonEmptyString(input.approver)) reasons.push('APPROVER_MISSING');
  if (parseIsoInstant(input.dated_at) === null)
    reasons.push('DATED_AT_INVALID');

  const frozen = freezeReasons(reasons);
  return Object.freeze({ valid: frozen.length === 0, reasons: frozen });
}
