/**
 * BPB-FULL-PLATFORM-COVERAGE D2 - full-platform coverage policy (non-activating).
 *
 * Pure, deterministic verdict functions for feature 61
 * (features/feature-61-full-platform-coverage.md, FR-001, FR-002, FR-005,
 * FR-006, FR-008). Deliberately has NO I/O: no Prisma, no Nest, no clock, no
 * filesystem, no network. It enables no route, navigation entry or job and
 * grants no authority: the signed release profile (ADR-007) is the only
 * enablement source, and a profile verdict never closes the full-platform gate.
 *
 * Cells are counted per family and per country, never materialised one by one
 * in the request path (Non-Functional Requirements, Scale).
 */
import {
  AFRICAN_UN_MEMBER_COUNTRY_CODES,
  CENSUS_INSTITUTION_TYPES,
} from './full-platform-coverage-census.catalogue';

// --------------------------------------------------------------- vocabulary

/** FR-001: the four, and only four, family states. */
export const COVERAGE_FAMILY_STATES = [
  'EVIDENCED',
  'ENABLED_IN_PROFILE',
  'DISABLED_RUNTIME',
  'LATER_TRANCHE',
] as const;
export type CoverageFamilyState = (typeof COVERAGE_FAMILY_STATES)[number];

export type CoverageGate = 'OPEN' | 'CLOSED';

export interface CoverageFamilyRow {
  readonly familyId: string;
  readonly state: string;
  /** Requirement ids (source spans) whose outcome is still owed. */
  readonly outstandingOutcomes: readonly string[];
  /** Retained evidence references (anchor run, owner receipt, review). */
  readonly evidenceRefs: readonly string[];
}

/** One row of the active (signed) release profile. */
export interface CoverageProfileRow {
  readonly familyId: string;
}

/** The census input whose completeness FR-005 checks. */
export interface CoverageCensusInput {
  readonly countries: readonly string[];
  readonly institutionTypes: readonly string[];
  readonly familyIds: readonly string[];
}

/** Canonical lists the census input is checked against (O-61-1, FR-005). */
export interface CoverageCatalogue {
  readonly countries: readonly string[];
  readonly institutionTypes: readonly string[];
}

/** One retained evidence record for one census cell. */
export interface CoverageCellEvidence {
  readonly familyId: string;
  readonly country: string;
  readonly institutionType: string;
  readonly evidenceRef: string;
}

export interface CoverageCounts {
  readonly unmapped_required_outcome: number;
  readonly missing_country_institution_evidence: number;
  readonly required_cells: number;
  readonly evidenced_cells: number;
}

export interface CoverageVerdict {
  readonly gate: CoverageGate;
  readonly openReasons: readonly string[];
  readonly counts: CoverageCounts;
  /** Profile rows refused because the register does not know the family. */
  readonly rejectedProfileRows: readonly string[];
}

export interface CoverageEvaluationInput {
  readonly register: readonly CoverageFamilyRow[];
  readonly profileRows: readonly CoverageProfileRow[];
  readonly census: CoverageCensusInput;
  readonly evidence?: readonly CoverageCellEvidence[];
  readonly catalogue?: CoverageCatalogue;
}

export const DEFAULT_COVERAGE_CATALOGUE: CoverageCatalogue = {
  countries: AFRICAN_UN_MEMBER_COUNTRY_CODES,
  institutionTypes: CENSUS_INSTITUTION_TYPES,
};

const STATE_SET: ReadonlySet<string> = new Set(COVERAGE_FAMILY_STATES);

export function isCoverageFamilyState(v: unknown): v is CoverageFamilyState {
  return typeof v === 'string' && STATE_SET.has(v);
}

// ------------------------------------------------------- census completeness

/**
 * FR-005: every canonical type, country and register family must appear in
 * the census input. Omissions, unknown codes and duplicates are named reasons;
 * an unknown code is a failure, never a new country (Edge Cases).
 */
export function checkCensusCompleteness(
  census: CoverageCensusInput,
  registerFamilyIds: readonly string[],
  catalogue: CoverageCatalogue = DEFAULT_COVERAGE_CATALOGUE,
): string[] {
  const reasons: string[] = [];
  if (catalogue.countries.length === 0)
    reasons.push('census_catalogue_missing:countries');
  if (catalogue.institutionTypes.length === 0) {
    reasons.push('census_catalogue_missing:institution_types');
  }
  if (registerFamilyIds.length === 0)
    reasons.push('census_catalogue_missing:families');
  axisReasons(
    reasons,
    'institution_type',
    census.institutionTypes,
    catalogue.institutionTypes,
  );
  axisReasons(reasons, 'country', census.countries, catalogue.countries);
  axisReasons(reasons, 'family', census.familyIds, registerFamilyIds);
  return reasons;
}

function axisReasons(
  out: string[],
  axis: string,
  given: readonly string[],
  canonical: readonly string[],
): void {
  const canon = new Set(canonical);
  const seen = new Set<string>();
  for (const value of given) {
    if (seen.has(value)) out.push(`duplicate_census_cell:${axis}:${value}`);
    seen.add(value);
    if (!canon.has(value)) out.push(`census_unknown_${axis}:${value}`);
  }
  for (const value of canonical) {
    if (!seen.has(value)) out.push(`census_missing_${axis}:${value}`);
  }
}

// ----------------------------------------------------------- outcome counts

/**
 * FR-001 / SC-003: a family's outstanding outcomes stay counted unless it is
 * EVIDENCED with retained evidence. LATER_TRANCHE and DISABLED_RUNTIME change
 * the count by zero; ENABLED_IN_PROFILE is not evidence. A family with no
 * listed outcome still counts once, so an emptied row never disappears.
 */
export function familyUnmappedOutcomes(row: CoverageFamilyRow): number {
  if (row.state === 'EVIDENCED' && row.evidenceRefs.length > 0) return 0;
  return Math.max(1, new Set(row.outstandingOutcomes).size);
}

// ------------------------------------------------------------- full gate

/**
 * FR-002 / FR-006: the full-platform completion gate. Pure function from the
 * register rows and the active profile rows (plus the census input and
 * retained evidence) to `{ gate, openReasons, counts }`. The profile rows can
 * only be rejected (`unknown_family`); they never reduce a count or close the
 * gate. CLOSED only when every required cell has retained evidence and no
 * reason is open.
 */
export function evaluateFullPlatformCoverage(
  input: CoverageEvaluationInput,
): CoverageVerdict {
  const catalogue = input.catalogue ?? DEFAULT_COVERAGE_CATALOGUE;
  const reasons: string[] = [];
  const families = registerFamilies(input.register, reasons);
  const familyIds = [...families.keys()];
  reasons.push(...checkCensusCompleteness(input.census, familyIds, catalogue));

  const evidenced = evidencedCellsByFamilyCountry(
    input.evidence ?? [],
    families,
    catalogue,
    reasons,
  );
  const types = catalogue.institutionTypes.length;
  const requiredCells = types * catalogue.countries.length * familyIds.length;
  let evidencedCells = 0;
  let unmapped = 0;
  for (const [familyId, row] of families) {
    const owed = familyUnmappedOutcomes(row);
    unmapped += owed;
    if (owed > 0)
      reasons.push(`unmapped_outcomes:${familyId}:${row.state}:${owed}`);
    for (const country of catalogue.countries) {
      const have = evidenced.get(`${familyId}|${country}`)?.size ?? 0;
      evidencedCells += have;
      if (have < types) {
        reasons.push(
          `missing_evidence:${familyId}:${country}:${types - have}_of_${types}`,
        );
      }
    }
  }
  const missing = requiredCells - evidencedCells;
  const rejectedProfileRows = input.profileRows
    .filter((p) => !families.has(p.familyId))
    .map((p) => `unknown_family:${p.familyId}`);
  const closed =
    reasons.length === 0 &&
    missing === 0 &&
    unmapped === 0 &&
    requiredCells > 0;
  return {
    gate: closed ? 'CLOSED' : 'OPEN',
    openReasons: reasons,
    counts: {
      unmapped_required_outcome: unmapped,
      missing_country_institution_evidence: missing,
      required_cells: requiredCells,
      evidenced_cells: evidencedCells,
    },
    rejectedProfileRows,
  };
}

function registerFamilies(
  register: readonly CoverageFamilyRow[],
  reasons: string[],
): Map<string, CoverageFamilyRow> {
  const families = new Map<string, CoverageFamilyRow>();
  for (const row of register) {
    if (families.has(row.familyId)) {
      reasons.push(`duplicate_family:${row.familyId}`);
      continue;
    }
    if (!isCoverageFamilyState(row.state)) {
      reasons.push(`invalid_family_state:${row.familyId}`);
    }
    families.set(row.familyId, row);
  }
  return families;
}

function evidencedCellsByFamilyCountry(
  evidence: readonly CoverageCellEvidence[],
  families: ReadonlyMap<string, CoverageFamilyRow>,
  catalogue: CoverageCatalogue,
  reasons: string[],
): Map<string, Set<string>> {
  const countries = new Set(catalogue.countries);
  const types = new Set(catalogue.institutionTypes);
  const byKey = new Map<string, Set<string>>();
  for (const e of evidence) {
    const cell = `${e.familyId}:${e.country}:${e.institutionType}`;
    if (
      !families.has(e.familyId) ||
      !countries.has(e.country) ||
      !types.has(e.institutionType)
    ) {
      reasons.push(`evidence_unknown_cell:${cell}`);
      continue;
    }
    if (e.evidenceRef.trim() === '') {
      reasons.push(`evidence_without_ref:${cell}`);
      continue;
    }
    const key = `${e.familyId}|${e.country}`;
    const set = byKey.get(key) ?? new Set<string>();
    if (set.has(e.institutionType))
      reasons.push(`duplicate_census_cell:${cell}`);
    set.add(e.institutionType);
    byKey.set(key, set);
  }
  return byKey;
}

// ------------------------------------------------------------- profile gate

export interface ProfileGateVerdict {
  readonly profileGreen: boolean;
  readonly admittedFamilies: readonly string[];
  readonly rejectedProfileRows: readonly string[];
}

/**
 * FR-006: the profile evaluation, kept separate from the full-platform gate.
 * A profile row naming a family the register does not know is rejected and
 * enables nothing (Edge Cases, `unknown_family`). A profile is green when it
 * names at least one row and every row is a known family whose state is
 * ENABLED_IN_PROFILE or EVIDENCED. Its result is never an input to
 * `evaluateFullPlatformCoverage`.
 */
export function evaluateProfileGate(
  register: readonly CoverageFamilyRow[],
  profileRows: readonly CoverageProfileRow[],
): ProfileGateVerdict {
  const byId = new Map(register.map((r) => [r.familyId, r] as const));
  const admitted: string[] = [];
  const rejected: string[] = [];
  for (const p of profileRows) {
    const row = byId.get(p.familyId);
    if (!row) rejected.push(`unknown_family:${p.familyId}`);
    else if (row.state === 'ENABLED_IN_PROFILE' || row.state === 'EVIDENCED') {
      admitted.push(p.familyId);
    } else rejected.push(`family_not_enabled:${p.familyId}`);
  }
  return {
    profileGreen: profileRows.length > 0 && rejected.length === 0,
    admittedFamilies: admitted,
    rejectedProfileRows: rejected,
  };
}

// -------------------------------------------------------- FR-008 candidates

export const DISCOVERY_CANDIDATE_KINDS = [
  'COUNTRY',
  'LANGUAGE',
  'CURRICULUM',
  'REGULATOR',
  'PROVIDER',
] as const;
export type DiscoveryCandidateKind = (typeof DISCOVERY_CANDIDATE_KINDS)[number];

export interface DiscoveryCandidate {
  readonly kind: DiscoveryCandidateKind;
  readonly code: string;
}

export interface CandidateCensus {
  readonly cellsByKind: Readonly<Record<DiscoveryCandidateKind, number>>;
  /** Always empty: a candidate is never an activation default (FR-008). */
  readonly activationDefaults: readonly string[];
  readonly reasons: readonly string[];
}

/**
 * FR-008: named countries, languages, curricula, regulators and providers in
 * discovery documents are counted as census cells only. Duplicates count once
 * with a `duplicate_census_cell` reason; a country outside the canonical set
 * is a failure, not a new country.
 */
export function countCandidateCensusCells(
  candidates: readonly DiscoveryCandidate[],
  catalogue: CoverageCatalogue = DEFAULT_COVERAGE_CATALOGUE,
): CandidateCensus {
  const countries = new Set(catalogue.countries);
  const seen = new Set<string>();
  const reasons: string[] = [];
  const cells: Record<DiscoveryCandidateKind, number> = {
    COUNTRY: 0,
    LANGUAGE: 0,
    CURRICULUM: 0,
    REGULATOR: 0,
    PROVIDER: 0,
  };
  for (const c of candidates) {
    const key = `${c.kind}:${c.code}`;
    if (seen.has(key)) {
      reasons.push(`duplicate_census_cell:${key}`);
      continue;
    }
    seen.add(key);
    if (c.kind === 'COUNTRY' && !countries.has(c.code)) {
      reasons.push(`census_unknown_country:${c.code}`);
      continue;
    }
    cells[c.kind] += 1;
  }
  return { cellsByKind: cells, activationDefaults: [], reasons };
}
