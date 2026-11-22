/**
 * FR-008 (BP-GLOBAL-AC-013): exactly one explicit applicability cell per
 * feature-18 requirement row and per global acceptance criterion
 * BP_GLOBAL_AC_001..013, transcribed from
 * docs/product/PRODUCT_REQUIREMENT_REGISTER.csv rows 52/54/55 — the
 * FIRST_SCHOOL_PORTAL_V1 rows 38/40/42 (BP-FIN-CORRECTION-001,
 * BP-FIN-MANUAL-SETTLEMENT-001, BP-FIN-VIEW-001). This register mirrors the
 * feature-19 applicability register
 * (finance-collection/applicability/finance-collection-applicability.register.ts)
 * and replaces the PILOT cell array that the feature-18 catalogue used to
 * inline for these rows.
 *
 * A PENDING cell is an open owner/reviewer disposition (LB-06 / O5): it is an
 * unanswered product question, recorded exactly as the register states it, and
 * it is never read as satisfied. Nothing here may be flipped to APPLIES without
 * the owner's recorded disposition; a signed staging profile can only supply a
 * runtime cell override for a locally requested exercise row (ADR-007 section
 * 2a, INV-AUTHZ-045), which is not production approval.
 */
export type ApplicabilityValue = 'APPLIES' | 'PENDING';

export type FinanceAdjustmentsRecordKind = 'ATOMIC_REQUIREMENT';

export type FinanceAdjustmentsRegisterProfile = 'PILOT_TEMPLATE_UNAPPROVED';

export interface FinanceAdjustmentsApplicabilityRow {
  readonly recordKind: FinanceAdjustmentsRecordKind;
  readonly profile: FinanceAdjustmentsRegisterProfile;
  /** One 1-based CSV line of PRODUCT_REQUIREMENT_REGISTER.csv. */
  readonly registerRow: number;
  readonly cells: Readonly<Record<string, ApplicabilityValue>>;
}

export const GLOBAL_ACCEPTANCE_CRITERIA: readonly string[] = Object.freeze(
  Array.from(
    { length: 13 },
    (_, i) => `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`,
  ),
);

/**
 * The three FIRST_SCHOOL_PORTAL_V1 finance rows of this feature, by register
 * line: 52 (BP-FIN-CORRECTION-001), 54 (BP-FIN-MANUAL-SETTLEMENT-001) and
 * 55 (BP-FIN-VIEW-001). BP-FIN-EXPORT-001 (line 53) is list B and
 * OWNER-EXPORT-001 territory, not one of these three rows.
 */
export const FINANCE_ADJUSTMENTS_REGISTER_ROWS: Readonly<
  Record<string, number>
> = Object.freeze({
  'BP-FIN-CORRECTION-001': 52,
  'BP-FIN-MANUAL-SETTLEMENT-001': 54,
  'BP-FIN-VIEW-001': 55,
});

/** Builds a full 13-cell row: every listed criterion PENDING, others APPLIES. */
function row(registerRow: number, pending: readonly number[]) {
  const cells: Record<string, ApplicabilityValue> = {};
  GLOBAL_ACCEPTANCE_CRITERIA.forEach((criterion, index) => {
    cells[criterion] = pending.includes(index + 1) ? 'PENDING' : 'APPLIES';
  });
  return Object.freeze({
    recordKind: 'ATOMIC_REQUIREMENT' as const,
    profile: 'PILOT_TEMPLATE_UNAPPROVED' as const,
    registerRow,
    cells: Object.freeze(cells),
  });
}

/**
 * CSV rows 52/54/55 carry BP_GLOBAL_AC_005 PENDING and 001..004, 006..013
 * APPLIES for all three rows. The PENDING cell stays PENDING here: O5 owns the
 * disposition, and no engineering change may pre-empt it.
 */
export const FINANCE_ADJUSTMENTS_APPLICABILITY: Readonly<
  Record<string, FinanceAdjustmentsApplicabilityRow>
> = Object.freeze({
  'BP-FIN-CORRECTION-001': row(52, [5]),
  'BP-FIN-MANUAL-SETTLEMENT-001': row(54, [5]),
  'BP-FIN-VIEW-001': row(55, [5]),
});

export type ApplicabilityRefusal =
  'UNKNOWN_ROW' | 'INCOMPLETE_ROW' | 'PENDING_CELL';

export interface ApplicabilityDecision {
  readonly activatable: boolean;
  readonly refusal: ApplicabilityRefusal | null;
  readonly pendingCells: readonly string[];
}

/** Flags only the 13 registered criteria; other keys are not cells. */
function isCriterion(criterion: string): boolean {
  return GLOBAL_ACCEPTANCE_CRITERIA.includes(criterion);
}

/**
 * The effective 13 cells of one register row, in criterion order: a signed
 * cell override wins only for a criterion the row already declares, so an
 * unknown key can neither add nor remove a criterion. Undefined for a row this
 * register does not own.
 */
export function financeAdjustmentsApplicabilityCells(
  requirementId: string,
  overrides: Readonly<
    Record<string, Readonly<Record<string, ApplicabilityValue>>>
  > = {},
): readonly ApplicabilityValue[] | undefined {
  const entry = FINANCE_ADJUSTMENTS_APPLICABILITY[requirementId];
  if (!entry) return undefined;
  const override = overrides[requirementId] ?? {};
  return GLOBAL_ACCEPTANCE_CRITERIA.map((criterion) => {
    const signed = override[criterion];
    const value = entry.cells[criterion];
    return signed !== undefined && isCriterion(criterion) ? signed : value;
  });
}

/** The PENDING criteria of one row, in criterion order; unknown rows yield []. */
export function financeAdjustmentsPendingCriteria(
  requirementId: string,
  overrides: Readonly<
    Record<string, Readonly<Record<string, ApplicabilityValue>>>
  > = {},
): string[] {
  const cells = financeAdjustmentsApplicabilityCells(requirementId, overrides);
  if (!cells) return [];
  return GLOBAL_ACCEPTANCE_CRITERIA.filter(
    (_, index) => cells[index] === 'PENDING',
  );
}

/**
 * Deny-by-default applicability decision for one feature-18 row. A row is
 * activatable only when it is known to this register, carries exactly one value
 * for each of the 13 criteria, and has no PENDING cell left after any signed
 * override. Any other shape refuses; the first failing reason is returned.
 * Rows outside the three this register owns are not decided here.
 */
export function financeAdjustmentsApplicabilityDecision(
  requirementId: string,
  overrides: Readonly<
    Record<string, Readonly<Record<string, ApplicabilityValue>>>
  > = {},
): ApplicabilityDecision {
  const entry = FINANCE_ADJUSTMENTS_APPLICABILITY[requirementId];
  if (!entry) {
    return { activatable: false, refusal: 'UNKNOWN_ROW', pendingCells: [] };
  }
  const cells = financeAdjustmentsApplicabilityCells(requirementId, overrides);
  const pendingCells = financeAdjustmentsPendingCriteria(
    requirementId,
    overrides,
  );
  if (
    !cells ||
    cells.length !== GLOBAL_ACCEPTANCE_CRITERIA.length ||
    Object.keys(entry.cells).length !== GLOBAL_ACCEPTANCE_CRITERIA.length ||
    !GLOBAL_ACCEPTANCE_CRITERIA.every(
      (criterion) =>
        entry.cells[criterion] === 'APPLIES' ||
        entry.cells[criterion] === 'PENDING',
    )
  ) {
    return { activatable: false, refusal: 'INCOMPLETE_ROW', pendingCells };
  }
  if (pendingCells.length > 0) {
    return { activatable: false, refusal: 'PENDING_CELL', pendingCells };
  }
  return { activatable: true, refusal: null, pendingCells };
}

/** Unknown rows and PENDING cells both fail closed. */
export function financeAdjustmentsRowApplicable(
  requirementId: string,
  overrides: Readonly<
    Record<string, Readonly<Record<string, ApplicabilityValue>>>
  > = {},
): boolean {
  return financeAdjustmentsApplicabilityDecision(requirementId, overrides)
    .activatable;
}
