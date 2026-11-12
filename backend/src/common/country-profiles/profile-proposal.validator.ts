/**
 * FR-008 (`BP-TARGET-PROFILE-PROPOSAL-001`, `BP-TARGET-PROFILE-PROPOSAL-AC-001`,
 * US-11.1) and FR-009 (`BP-COUNTRY-PROFILE-EVIDENCE-001`).
 *
 * Engineering can specify an approved country and cohort test target without a
 * built artifact; such a proposal never satisfies runtime release admission and
 * is never labelled enabled. A country profile is a versioned record keyed by
 * ISO 3166-1 alpha-2 code plus version; absent evidence keeps the dependent
 * claim unavailable.
 *
 * `ENABLED` is NOT a catalogue state: it belongs to the signed release profile
 * (ADR-007, PROPOSED). Nothing here can admit, enable or activate anything.
 *
 * Group g2 imports COUNTRY_PROFILE_CATALOGUE_STATUSES,
 * CountryProfileCatalogueStatus, isCountryProfileCatalogueStatus,
 * validateCountryProfileVersion and isAdmissibleForRuntimeRelease from this
 * file by these exact names.
 */
import {
  asRecord,
  freezeReasons,
  isCatalogueCountryCode,
  isNonEmptyString,
  isNonEmptyStringList,
  parseIsoInstant,
} from './evidence-shape.helper';

export const COUNTRY_PROFILE_CATALOGUE_STATUSES = [
  'PROPOSAL',
  'EVIDENCED',
  'RETIRED',
] as const;
export type CountryProfileCatalogueStatus =
  (typeof COUNTRY_PROFILE_CATALOGUE_STATUSES)[number];

export function isCountryProfileCatalogueStatus(
  value: unknown,
): value is CountryProfileCatalogueStatus {
  return (
    typeof value === 'string' &&
    (COUNTRY_PROFILE_CATALOGUE_STATUSES as readonly string[]).includes(value)
  );
}

export const TEXT_DIRECTIONS = ['LTR', 'RTL'] as const;
export type TextDirection = (typeof TEXT_DIRECTIONS)[number];

/**
 * Every claim a profile version makes that FR-009 says must be supported by
 * evidence. A claim without an evidence ref stays unavailable.
 */
export const COUNTRY_PROFILE_DEPENDENT_CLAIMS = [
  'institution_types',
  'locales',
  'scripts',
  'direction',
  'timezone_policy',
  'calendar_policy',
  'phone_rules',
  'address_rules',
  'name_rules',
  'label_sets',
  'currencies',
  'device_envelope',
] as const;
export type CountryProfileDependentClaim =
  (typeof COUNTRY_PROFILE_DEPENDENT_CLAIMS)[number];

export interface CountryProfileVersionRecord {
  readonly country_code: string;
  readonly version: number;
  readonly institution_types: readonly string[];
  readonly locales: readonly string[];
  /** ISO 15924 script codes, for example `Latn`, `Arab`, `Ethi`. */
  readonly scripts: readonly string[];
  readonly direction: TextDirection;
  readonly timezone_policy: Readonly<Record<string, unknown>>;
  readonly calendar_policy: Readonly<Record<string, unknown>>;
  readonly phone_rules: Readonly<Record<string, unknown>>;
  readonly address_rules: Readonly<Record<string, unknown>>;
  readonly name_rules: Readonly<Record<string, unknown>>;
  readonly label_sets: Readonly<Record<string, unknown>>;
  /** ISO 4217 codes. */
  readonly currencies: readonly string[];
  readonly device_envelope_ref: string | null;
  readonly evidence_refs: Readonly<
    Partial<Record<CountryProfileDependentClaim, readonly string[]>>
  >;
  readonly status: CountryProfileCatalogueStatus;
}

export type CountryProfileVersionRefusal =
  | 'RECORD_NOT_AN_OBJECT'
  | 'COUNTRY_CODE_INVALID'
  | 'VERSION_NOT_POSITIVE_INTEGER'
  | 'STATUS_ENABLED_IS_NOT_A_CATALOGUE_STATE'
  | 'STATUS_UNKNOWN'
  | 'INSTITUTION_TYPES_MISSING'
  | 'LOCALES_MISSING'
  | 'SCRIPTS_INVALID'
  | 'DIRECTION_INVALID'
  | 'TIMEZONE_POLICY_MISSING'
  | 'CALENDAR_POLICY_MISSING'
  | 'PHONE_RULES_MISSING'
  | 'ADDRESS_RULES_MISSING'
  | 'NAME_RULES_MISSING'
  | 'LABEL_SETS_MISSING'
  | 'CURRENCIES_INVALID'
  | 'DEVICE_ENVELOPE_REF_INVALID'
  | 'EVIDENCE_REFS_MISSING'
  | 'EVIDENCE_REF_MALFORMED'
  | 'EVIDENCED_CLAIM_WITHOUT_EVIDENCE'
  | 'EVIDENCED_WITHOUT_DEVICE_ENVELOPE';

export interface CountryProfileVersionVerdict {
  readonly valid: boolean;
  readonly reasons: readonly CountryProfileVersionRefusal[];
  /** Claims with no evidence ref; each stays unavailable (FR-009). */
  readonly unavailable_claims: readonly CountryProfileDependentClaim[];
}

/** Content-addressed evidence ref: `<repository path>@sha256:<64 hex>`. */
const EVIDENCE_REF_PATTERN = /^[^\s@]+@sha256:[0-9a-f]{64}$/;
const SCRIPT_PATTERN = /^[A-Z][a-z]{3}$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

export function isContentAddressedEvidenceRef(value: unknown): value is string {
  return typeof value === 'string' && EVIDENCE_REF_PATTERN.test(value);
}

const RULE_SET_FIELDS: ReadonlyArray<
  readonly [keyof CountryProfileVersionRecord, CountryProfileVersionRefusal]
> = Object.freeze([
  ['timezone_policy', 'TIMEZONE_POLICY_MISSING'],
  ['calendar_policy', 'CALENDAR_POLICY_MISSING'],
  ['phone_rules', 'PHONE_RULES_MISSING'],
  ['address_rules', 'ADDRESS_RULES_MISSING'],
  ['name_rules', 'NAME_RULES_MISSING'],
  ['label_sets', 'LABEL_SETS_MISSING'],
] as const);

function checkStatus(
  status: unknown,
  reasons: CountryProfileVersionRefusal[],
): void {
  if (status === 'ENABLED') {
    reasons.push('STATUS_ENABLED_IS_NOT_A_CATALOGUE_STATE');
  } else if (!isCountryProfileCatalogueStatus(status)) {
    reasons.push('STATUS_UNKNOWN');
  }
}

function checkShape(
  input: Readonly<Record<string, unknown>>,
  reasons: CountryProfileVersionRefusal[],
): void {
  if (!isCatalogueCountryCode(input.country_code)) {
    reasons.push('COUNTRY_CODE_INVALID');
  }
  if (
    typeof input.version !== 'number' ||
    !Number.isSafeInteger(input.version) ||
    input.version < 1
  ) {
    reasons.push('VERSION_NOT_POSITIVE_INTEGER');
  }
  if (!isNonEmptyStringList(input.institution_types)) {
    reasons.push('INSTITUTION_TYPES_MISSING');
  }
  if (!isNonEmptyStringList(input.locales)) reasons.push('LOCALES_MISSING');
  if (
    !isNonEmptyStringList(input.scripts) ||
    !input.scripts.every((script) => SCRIPT_PATTERN.test(script))
  ) {
    reasons.push('SCRIPTS_INVALID');
  }
  if (!(TEXT_DIRECTIONS as readonly unknown[]).includes(input.direction)) {
    reasons.push('DIRECTION_INVALID');
  }
  for (const [field, refusal] of RULE_SET_FIELDS) {
    if (!asRecord(input[field])) reasons.push(refusal);
  }
  if (
    !isNonEmptyStringList(input.currencies) ||
    !input.currencies.every((code) => CURRENCY_PATTERN.test(code))
  ) {
    reasons.push('CURRENCIES_INVALID');
  }
  const envelopeRef = input.device_envelope_ref;
  if (
    envelopeRef !== null &&
    envelopeRef !== undefined &&
    !isContentAddressedEvidenceRef(envelopeRef)
  ) {
    reasons.push('DEVICE_ENVELOPE_REF_INVALID');
  }
}

function checkEvidence(
  input: Readonly<Record<string, unknown>>,
  reasons: CountryProfileVersionRefusal[],
): readonly CountryProfileDependentClaim[] {
  const evidence = asRecord(input.evidence_refs);
  if (!evidence) {
    reasons.push('EVIDENCE_REFS_MISSING');
    return COUNTRY_PROFILE_DEPENDENT_CLAIMS;
  }
  const unavailable: CountryProfileDependentClaim[] = [];
  for (const claim of COUNTRY_PROFILE_DEPENDENT_CLAIMS) {
    const refs = evidence[claim];
    if (refs === undefined || (Array.isArray(refs) && refs.length === 0)) {
      unavailable.push(claim);
      continue;
    }
    if (!Array.isArray(refs) || !refs.every(isContentAddressedEvidenceRef)) {
      reasons.push('EVIDENCE_REF_MALFORMED');
      unavailable.push(claim);
    }
  }
  if (input.status === 'EVIDENCED') {
    if (unavailable.length > 0) {
      reasons.push('EVIDENCED_CLAIM_WITHOUT_EVIDENCE');
    }
    if (!isContentAddressedEvidenceRef(input.device_envelope_ref)) {
      reasons.push('EVIDENCED_WITHOUT_DEVICE_ENVELOPE');
    }
  }
  return Object.freeze(unavailable);
}

/**
 * Validates one CountryProfileVersion catalogue record (FR-009). A PROPOSAL
 * may carry claims without evidence (they are reported as unavailable);
 * EVIDENCED requires evidence for every dependent claim.
 */
export function validateCountryProfileVersion(
  record: unknown,
): CountryProfileVersionVerdict {
  const input = asRecord(record);
  if (!input) {
    return Object.freeze({
      valid: false,
      reasons: freezeReasons<CountryProfileVersionRefusal>([
        'RECORD_NOT_AN_OBJECT',
      ]),
      unavailable_claims: COUNTRY_PROFILE_DEPENDENT_CLAIMS,
    });
  }
  const reasons: CountryProfileVersionRefusal[] = [];
  checkStatus(input.status, reasons);
  checkShape(input, reasons);
  const unavailable = checkEvidence(input, reasons);
  const frozen = freezeReasons(reasons);
  return Object.freeze({
    valid: frozen.length === 0,
    reasons: frozen,
    unavailable_claims: unavailable,
  });
}

/* ------------------------------------------------------------------------ */
/* FR-008 target-profile proposal                                            */
/* ------------------------------------------------------------------------ */

/**
 * A country and cohort test target engineering may design and test against
 * before any release artifact exists. No artifact field is required.
 */
export interface TargetProfileProposal {
  readonly country_code: string;
  readonly cohort_label: string;
  /** Research records (content-addressed) the cohort is drawn from. */
  readonly research_refs: readonly string[];
  readonly approver: string;
  readonly approved_at: string;
  /** Always `PROPOSAL`; any other label, including `ENABLED`, is refused. */
  readonly status: 'PROPOSAL';
}

export type TargetProfileProposalRefusal =
  | 'PROPOSAL_NOT_AN_OBJECT'
  | 'COUNTRY_CODE_INVALID'
  | 'COHORT_MISSING'
  | 'RESEARCH_REFS_INVALID'
  | 'APPROVER_MISSING'
  | 'APPROVED_AT_INVALID'
  | 'PROPOSAL_LABELLED_ENABLED'
  | 'PROPOSAL_STATUS_INVALID';

export interface TargetProfileProposalVerdict {
  readonly valid: boolean;
  readonly reasons: readonly TargetProfileProposalRefusal[];
}

export function validateTargetProfileProposal(
  proposal: unknown,
): TargetProfileProposalVerdict {
  const input = asRecord(proposal);
  if (!input) {
    return Object.freeze({
      valid: false,
      reasons: freezeReasons<TargetProfileProposalRefusal>([
        'PROPOSAL_NOT_AN_OBJECT',
      ]),
    });
  }
  const reasons: TargetProfileProposalRefusal[] = [];
  if (!isCatalogueCountryCode(input.country_code)) {
    reasons.push('COUNTRY_CODE_INVALID');
  }
  if (!isNonEmptyString(input.cohort_label)) reasons.push('COHORT_MISSING');
  if (
    !Array.isArray(input.research_refs) ||
    input.research_refs.length === 0 ||
    !input.research_refs.every(isContentAddressedEvidenceRef)
  ) {
    reasons.push('RESEARCH_REFS_INVALID');
  }
  if (!isNonEmptyString(input.approver)) reasons.push('APPROVER_MISSING');
  if (parseIsoInstant(input.approved_at) === null) {
    reasons.push('APPROVED_AT_INVALID');
  }
  if (input.status === 'ENABLED') {
    reasons.push('PROPOSAL_LABELLED_ENABLED');
  } else if (input.status !== 'PROPOSAL') {
    reasons.push('PROPOSAL_STATUS_INVALID');
  }
  const frozen = freezeReasons(reasons);
  return Object.freeze({ valid: frozen.length === 0, reasons: frozen });
}

export const PROPOSAL_NOT_RELEASE_ADMISSIBLE =
  'PROPOSAL_NOT_RELEASE_ADMISSIBLE' as const;

export interface RuntimeReleaseAdmissionVerdict {
  readonly admissible: false;
  readonly reason: typeof PROPOSAL_NOT_RELEASE_ADMISSIBLE;
  readonly reasons: readonly (typeof PROPOSAL_NOT_RELEASE_ADMISSIBLE)[];
}

const NOT_ADMISSIBLE: RuntimeReleaseAdmissionVerdict = Object.freeze({
  admissible: false,
  reason: PROPOSAL_NOT_RELEASE_ADMISSIBLE,
  reasons: Object.freeze([PROPOSAL_NOT_RELEASE_ADMISSIBLE]),
});

/**
 * FR-008: a proposal (or any catalogue record, valid or not, of any status)
 * NEVER satisfies runtime release admission. Admission belongs only to the
 * signed release profile (ADR-007), which this module cannot see. The input is
 * deliberately ignored.
 */
export function isAdmissibleForRuntimeRelease(
  _proposal: unknown,
): RuntimeReleaseAdmissionVerdict {
  return NOT_ADMISSIBLE;
}
