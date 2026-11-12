import { PAYROLL_REGISTER_CELLS } from './payroll-register-cells.generated';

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
export function activationBlockers(
  row: Readonly<Record<string, string>>,
): string[] {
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

export interface PayrollRegisterInputRow {
  requirement_id: string;
  cells: Readonly<Record<string, string>>;
}

let cachedRuntimeBlockers: string[] | undefined;

/**
 * Activation blockers across every BP-PAYROLL-* register row (FR-031). Rows come
 * from the generated module, which `scripts/generate-payroll-register-cells.mjs
 * --check` keeps equal to the register; no repo doc is read at runtime. A
 * register without payroll rows blocks too, so the production check fails closed.
 */
export function payrollRegisterBlockers(
  rows: ReadonlyArray<PayrollRegisterInputRow> = PAYROLL_REGISTER_CELLS,
): string[] {
  const payrollRows = rows.filter((row) =>
    row.requirement_id.startsWith('BP-PAYROLL-'),
  );
  if (payrollRows.length === 0) return ['NO_PAYROLL_ROWS'];
  return payrollRows.flatMap((row) =>
    activationBlockers(row.cells).map(
      (cell) => `${row.requirement_id}:${cell}`,
    ),
  );
}

/** Cached for the process: the generated register cells are a checked-in module. */
export function payrollRuntimeBlockers(): string[] {
  cachedRuntimeBlockers ??= payrollRegisterBlockers();
  return cachedRuntimeBlockers;
}
