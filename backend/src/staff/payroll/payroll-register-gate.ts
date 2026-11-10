/**
 * Global acceptance applicability (FR-031, BP-GLOBAL-AC-001..013). Each
 * payroll register row carries cells BP_GLOBAL_AC_001..012 and 013. A cell
 * blocks activation until the owner's LB-06 review records APPLIES or
 * N/A:<decision-receipt-ref>. Cell values come only from that review; this
 * module never assigns them.
 */
export const PAYROLL_AC_CELLS = [
  'BP_GLOBAL_AC_001',
  'BP_GLOBAL_AC_002',
  'BP_GLOBAL_AC_003',
  'BP_GLOBAL_AC_004',
  'BP_GLOBAL_AC_005',
  'BP_GLOBAL_AC_006',
  'BP_GLOBAL_AC_007',
  'BP_GLOBAL_AC_008',
  'BP_GLOBAL_AC_009',
  'BP_GLOBAL_AC_010',
  'BP_GLOBAL_AC_011',
  'BP_GLOBAL_AC_012',
] as const;

export const PAYROLL_APPLICABILITY_CELL = 'BP_GLOBAL_AC_013';

const NOT_APPLICABLE = /^N\/A:.+$/;

/**
 * Returns the cells that block activation of one register row. An empty result
 * is the only state in which the row may be activated. A missing cell blocks.
 */
export function activationBlockers(row: Record<string, string>): string[] {
  const blockers: string[] = [];
  for (const cell of PAYROLL_AC_CELLS) {
    const value = row[cell];
    if (value !== 'APPLIES' && !(value && NOT_APPLICABLE.test(value))) {
      blockers.push(cell);
    }
  }
  if (row[PAYROLL_APPLICABILITY_CELL] !== 'APPLIES') {
    blockers.push(PAYROLL_APPLICABILITY_CELL);
  }
  return blockers;
}
