/**
 * BP-PROFILE-AC-MATRIX-001 (feature 41 FR-003, FR-004).
 *
 * Pure verdict over a proposed release profile's criterion matrix. Every global
 * criterion (BP-GLOBAL-AC-001..013) and every journey criterion must have one
 * cell: APPLIES, EVIDENCED or N/A. N/A needs a real reason, an evidence
 * reference and an approver; EVIDENCED needs an evidence reference. A missing,
 * stale or unsupported (blanket) cell blocks acceptance and is named exactly.
 * Every FR-004 scenario class needs retained evidence. Only the profile claims
 * that depend on a failing cell are invalidated.
 */

export const GLOBAL_CRITERIA: readonly string[] = Array.from(
  { length: 13 },
  (_, i) => `BP-GLOBAL-AC-${String(i + 1).padStart(3, '0')}`,
);

/** FR-004 named scenario classes; each needs retained evidence. */
export const MATRIX_SCENARIO_CLASSES = [
  'locale.scripts_rtl_names_phones_addresses',
  'locale.calendars_timezones_currencies',
  'device.low_end_representative',
  'network.constrained_lossy_long_offline',
  'device.power_process_kill',
  'device.storage_pressure',
  'device.app_pwa_update',
  'isolation.tenant_sibling_school_relationship',
  'isolation.shared_device_change',
  'provider.live_sandbox_separation',
  'provider.callbacks_timeout_late_result',
  'provider.exact_cost_currency_manual_recovery',
  'governance.accessibility_safeguarding_privacy_legal_retention',
  'operations.dashboards_alerts_runbooks_rto_rpo_owners',
] as const;
export type MatrixScenarioClass = (typeof MATRIX_SCENARIO_CLASSES)[number];

export type MatrixApplicability = 'APPLIES' | 'EVIDENCED' | 'N/A';

export interface MatrixCell {
  criterionId: string;
  applicability: MatrixApplicability;
  reason?: string;
  evidenceRef?: string;
  approver?: string;
  /** Digest of the subject the cell was evidenced against. */
  evidenceDigest?: string;
  /** Claim ids that cite this cell. */
  dependentClaims?: string[];
}

export interface MatrixScenarioEvidence {
  scenario: MatrixScenarioClass;
  evidenceRef?: string;
  /** An approved N/A for a scenario class needs reason and approver too. */
  notApplicable?: { reason?: string; approver?: string };
}

export interface ProfileCriterionMatrix {
  profileId: string;
  journeyCriteria: string[];
  cells: MatrixCell[];
  scenarios: MatrixScenarioEvidence[];
  /** Current digests by criterion id; a different cell digest is stale. */
  currentDigests?: Record<string, string>;
}

export type MatrixFailureKind =
  | 'missing_cell'
  | 'duplicate_cell'
  | 'blanket_na'
  | 'missing_evidence'
  | 'stale_cell'
  | 'missing_scenario_evidence';

export interface MatrixFailure {
  kind: MatrixFailureKind;
  /** The exact cell or scenario named. */
  ref: string;
}

export interface MatrixVerdict {
  accepted: boolean;
  failures: MatrixFailure[];
  /** Only the dependent profile claims are invalidated. */
  invalidatedClaims: string[];
  /** Proof to schedule for each failure. */
  scheduledProofs: string[];
}

/** Reasons that state nothing about the criterion: a blanket exclusion. */
const BLANKET_REASONS = new Set([
  'n/a',
  'na',
  'not applicable',
  'none',
  'all',
  '*',
  '-',
  'tbd',
  'todo',
  'disabled',
  'feature disabled',
]);

function hasText(value: string | undefined): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** N/A is never inferred from a feature being disabled (STRUCT-GLOBAL-AC-PENDING). */
export function isBlanketReason(reason: string | undefined): boolean {
  if (!hasText(reason)) return true;
  return BLANKET_REASONS.has(reason.trim().toLowerCase());
}

function cellFailures(
  cell: MatrixCell,
  currentDigests: Record<string, string> | undefined,
): MatrixFailure[] {
  const ref = cell.criterionId;
  if (cell.applicability === 'N/A') {
    if (
      isBlanketReason(cell.reason) ||
      !hasText(cell.approver) ||
      !hasText(cell.evidenceRef)
    ) {
      return [{ kind: 'blanket_na', ref }];
    }
    return [];
  }
  if (cell.applicability === 'EVIDENCED') {
    if (!hasText(cell.evidenceRef)) return [{ kind: 'missing_evidence', ref }];
    const current = currentDigests?.[ref];
    if (current !== undefined && cell.evidenceDigest !== current) {
      return [{ kind: 'stale_cell', ref }];
    }
  }
  return [];
}

function scenarioFailures(matrix: ProfileCriterionMatrix): MatrixFailure[] {
  const failures: MatrixFailure[] = [];
  for (const scenario of MATRIX_SCENARIO_CLASSES) {
    const row = matrix.scenarios.find((s) => s.scenario === scenario);
    const approvedNa =
      !!row?.notApplicable &&
      !isBlanketReason(row.notApplicable.reason) &&
      hasText(row.notApplicable.approver);
    if (!row || (!hasText(row.evidenceRef) && !approvedNa)) {
      failures.push({ kind: 'missing_scenario_evidence', ref: scenario });
    }
  }
  return failures;
}

/** FR-003 + FR-004 verdict. */
export function evaluateProfileMatrix(
  matrix: ProfileCriterionMatrix,
): MatrixVerdict {
  const required = [...GLOBAL_CRITERIA, ...matrix.journeyCriteria];
  const failures: MatrixFailure[] = [];
  const invalidated = new Set<string>();

  for (const criterionId of required) {
    const cells = matrix.cells.filter((c) => c.criterionId === criterionId);
    if (cells.length === 0) {
      failures.push({ kind: 'missing_cell', ref: criterionId });
      continue;
    }
    if (cells.length > 1) {
      failures.push({ kind: 'duplicate_cell', ref: criterionId });
    }
    for (const cell of cells) {
      const found = cellFailures(cell, matrix.currentDigests);
      failures.push(...found);
      if (found.length > 0) {
        (cell.dependentClaims ?? []).forEach((c) => invalidated.add(c));
      }
    }
  }
  failures.push(...scenarioFailures(matrix));

  return {
    accepted: failures.length === 0,
    failures,
    invalidatedClaims: [...invalidated].sort(),
    scheduledProofs: failures.map((f) => `${matrix.profileId}:${f.ref}`),
  };
}

/** FR-004: an unsupported profile stays undiscoverable and fails closed. */
export function isProfileDiscoverable(
  profileId: string,
  acceptedProfiles: readonly string[],
): boolean {
  return acceptedProfiles.includes(profileId);
}
