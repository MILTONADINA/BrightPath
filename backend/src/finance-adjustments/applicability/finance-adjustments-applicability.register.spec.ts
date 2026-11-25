import {
  FINANCE_ADJUSTMENTS_APPLICABILITY,
  FINANCE_ADJUSTMENTS_REGISTER_ROWS,
  GLOBAL_ACCEPTANCE_CRITERIA,
  financeAdjustmentsApplicabilityCells,
  financeAdjustmentsApplicabilityDecision,
  financeAdjustmentsPendingCriteria,
  financeAdjustmentsRowApplicable,
} from './finance-adjustments-applicability.register';

const ROWS = [
  'BP-FIN-CORRECTION-001',
  'BP-FIN-MANUAL-SETTLEMENT-001',
  'BP-FIN-VIEW-001',
];

/**
 * FR-008 (BP-GLOBAL-AC-013) feature-18 per-row applicability register: the
 * three FIRST_SCHOOL_PORTAL_V1 finance rows (feature rows 38/40/42, CSV lines
 * 52/54/55) with exactly one cell per global criterion. The cells are the
 * register's own, and BP_GLOBAL_AC_005 stays PENDING (O5 is an owner decision,
 * not an engineering one).
 */
describe('FR-008 finance-adjustments applicability register', () => {
  it('registers exactly the three FIRST_SCHOOL_PORTAL_V1 rows at CSV lines 52/54/55', () => {
    expect(Object.keys(FINANCE_ADJUSTMENTS_APPLICABILITY).sort()).toEqual(
      [...ROWS].sort(),
    );
    expect(FINANCE_ADJUSTMENTS_REGISTER_ROWS).toEqual({
      'BP-FIN-CORRECTION-001': 52,
      'BP-FIN-MANUAL-SETTLEMENT-001': 54,
      'BP-FIN-VIEW-001': 55,
    });
  });

  it('carries exactly one APPLIES/PENDING value for each of the 13 criteria', () => {
    expect(GLOBAL_ACCEPTANCE_CRITERIA).toHaveLength(13);
    for (const id of ROWS) {
      const entry = FINANCE_ADJUSTMENTS_APPLICABILITY[id];
      expect(Object.keys(entry.cells).sort()).toEqual(
        [...GLOBAL_ACCEPTANCE_CRITERIA].sort(),
      );
      for (const criterion of GLOBAL_ACCEPTANCE_CRITERIA) {
        expect(['APPLIES', 'PENDING']).toContain(entry.cells[criterion]);
      }
    }
  });

  it('keeps BP_GLOBAL_AC_005 PENDING on all three rows, as the CSV states', () => {
    for (const id of ROWS) {
      const entry = FINANCE_ADJUSTMENTS_APPLICABILITY[id];
      expect(entry.recordKind).toBe('ATOMIC_REQUIREMENT');
      expect(entry.profile).toBe('PILOT_TEMPLATE_UNAPPROVED');
      expect(financeAdjustmentsPendingCriteria(id)).toEqual([
        'BP_GLOBAL_AC_005',
      ]);
    }
  });

  it('refuses every row while the PENDING cell has no signed override', () => {
    for (const id of ROWS) {
      const decision = financeAdjustmentsApplicabilityDecision(id);
      expect(decision.activatable).toBe(false);
      expect(decision.refusal).toBe('PENDING_CELL');
      expect(decision.pendingCells).toEqual(['BP_GLOBAL_AC_005']);
      expect(financeAdjustmentsRowApplicable(id)).toBe(false);
    }
  });

  it('applies a signed override only for a criterion the row declares', () => {
    const overrides = {
      'BP-FIN-VIEW-001': {
        BP_GLOBAL_AC_005: 'APPLIES' as const,
        BP_GLOBAL_AC_099: 'APPLIES' as const,
      },
    };
    expect(
      financeAdjustmentsApplicabilityDecision('BP-FIN-VIEW-001', overrides),
    ).toEqual({ activatable: true, refusal: null, pendingCells: [] });
    expect(
      financeAdjustmentsApplicabilityCells('BP-FIN-VIEW-001', overrides),
    ).toHaveLength(13);
    // The register itself is untouched by a runtime override.
    expect(
      FINANCE_ADJUSTMENTS_APPLICABILITY['BP-FIN-VIEW-001'].cells
        .BP_GLOBAL_AC_005,
    ).toBe('PENDING');
  });

  it('fails closed for an unknown or empty row id', () => {
    expect(
      financeAdjustmentsApplicabilityDecision('BP-NOT-A-ROW').refusal,
    ).toBe('UNKNOWN_ROW');
    expect(financeAdjustmentsRowApplicable('')).toBe(false);
    expect(
      financeAdjustmentsApplicabilityCells('BP-NOT-A-ROW'),
    ).toBeUndefined();
  });

  it('is frozen so a runtime write cannot flip a cell', () => {
    const entry = FINANCE_ADJUSTMENTS_APPLICABILITY['BP-FIN-CORRECTION-001'];
    expect(Object.isFrozen(FINANCE_ADJUSTMENTS_APPLICABILITY)).toBe(true);
    expect(Object.isFrozen(entry.cells)).toBe(true);
  });
});
