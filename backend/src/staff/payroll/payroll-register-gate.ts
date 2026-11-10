import { readFileSync } from 'fs';
import { resolve } from 'path';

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

const REGISTER_PATH = resolve(
  __dirname,
  '../../../../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);

let cachedRuntimeBlockers: string[] | undefined;

/**
 * Activation blockers across every BP-PAYROLL-* register row, read at runtime
 * (FR-031). An unreadable register or a register without payroll rows blocks
 * too, so the production check fails closed.
 */
export function payrollRegisterBlockers(
  read: () => string = () => readFileSync(REGISTER_PATH, 'utf8'),
): string[] {
  let text: string;
  try {
    text = read();
  } catch {
    return ['REGISTER_UNREADABLE'];
  }
  const [header, ...lines] = text.split('\n').filter((line) => line.length > 0);
  const columns = header.split(',');
  const rows = lines
    .map((line) => {
      const fields = line.split(',');
      return Object.fromEntries(columns.map((c, i) => [c, fields[i]]));
    })
    .filter((row) => row.requirement_id?.startsWith('BP-PAYROLL-'));
  if (rows.length === 0) return ['NO_PAYROLL_ROWS'];
  return rows.flatMap((row) =>
    activationBlockers(row).map((cell) => `${row.requirement_id}:${cell}`),
  );
}

/** Cached for the process: the register is a checked-in file, not per-request state. */
export function payrollRuntimeBlockers(): string[] {
  cachedRuntimeBlockers ??= payrollRegisterBlockers();
  return cachedRuntimeBlockers;
}
