/**
 * Feature 49 (BPB-ALUMNI-OUTCOMES-INTERNATIONAL) FR-016 / BP-GLOBAL-AC-013.
 *
 * The per-row register cells of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv
 * columns BP_GLOBAL_AC_001..013 for the rows this feature owns. A PENDING cell
 * blocks activation of its row in every profile until the LB-06 review records
 * APPLIES or `N/A:<decision-receipt-ref>`; N/A is never inferred from a row
 * being disabled (STRUCT-GLOBAL-AC-PENDING). The cells are data copied from
 * the register, not decisions made here: no agent may flip a cell.
 */
export type AlumniOutcomesRowId =
  | 'BP-BLUEPRINT-0726-001'
  | 'BP-BLUEPRINT-0727-001'
  | 'BP-BLUEPRINT-0728-001'
  | 'BP-BLUEPRINT-0729-001'
  | 'BP-BLUEPRINT-0730-001'
  | 'BP-BLUEPRINT-0731-001'
  | 'BP-BLUEPRINT-0732-001'
  | 'BP-BLUEPRINT-0733-001';

export type RegisterCell = 'APPLIES' | 'PENDING' | `N/A:${string}`;

export const GLOBAL_AC_COLUMNS = [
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
  'BP_GLOBAL_AC_013',
] as const;

export type GlobalAcColumn = (typeof GLOBAL_AC_COLUMNS)[number];

type RowCells = Readonly<Record<GlobalAcColumn, RegisterCell>>;

function pendingRow(): RowCells {
  const cells = {} as Record<GlobalAcColumn, RegisterCell>;
  for (const column of GLOBAL_AC_COLUMNS) cells[column] = 'PENDING';
  cells.BP_GLOBAL_AC_013 = 'APPLIES';
  return Object.freeze(cells);
}

/** Record kind of each row (spec "Global acceptance applicability" table). */
export const ALUMNI_OUTCOMES_ROW_KIND: Readonly<
  Record<AlumniOutcomesRowId, 'CONTROL_PREREQUISITE' | 'ATOMIC_REQUIREMENT'>
> = Object.freeze({
  'BP-BLUEPRINT-0726-001': 'CONTROL_PREREQUISITE',
  'BP-BLUEPRINT-0727-001': 'ATOMIC_REQUIREMENT',
  'BP-BLUEPRINT-0728-001': 'ATOMIC_REQUIREMENT',
  'BP-BLUEPRINT-0729-001': 'CONTROL_PREREQUISITE',
  'BP-BLUEPRINT-0730-001': 'CONTROL_PREREQUISITE',
  'BP-BLUEPRINT-0731-001': 'ATOMIC_REQUIREMENT',
  'BP-BLUEPRINT-0732-001': 'CONTROL_PREREQUISITE',
  'BP-BLUEPRINT-0733-001': 'CONTROL_PREREQUISITE',
});

export const ALUMNI_OUTCOMES_REGISTER: Readonly<
  Record<AlumniOutcomesRowId, RowCells>
> = Object.freeze({
  'BP-BLUEPRINT-0726-001': pendingRow(),
  'BP-BLUEPRINT-0727-001': pendingRow(),
  'BP-BLUEPRINT-0728-001': pendingRow(),
  'BP-BLUEPRINT-0729-001': pendingRow(),
  'BP-BLUEPRINT-0730-001': pendingRow(),
  'BP-BLUEPRINT-0731-001': pendingRow(),
  'BP-BLUEPRINT-0732-001': pendingRow(),
  'BP-BLUEPRINT-0733-001': pendingRow(),
});

const NA_RECEIPT = /^N\/A:[A-Za-z0-9._:/-]{3,}$/;

/** A cell discharges activation only as APPLIES or N/A with a receipt ref. */
export function cellDischarged(cell: RegisterCell | undefined): boolean {
  if (cell === 'APPLIES') return true;
  return typeof cell === 'string' && NA_RECEIPT.test(cell);
}

/** Columns that still block activation of `rowId` (unknown row: everything). */
export function rowActivationBlockers(
  rowId: string,
  register: Readonly<Record<string, RowCells>> = ALUMNI_OUTCOMES_REGISTER,
): GlobalAcColumn[] {
  const cells = register[rowId];
  if (!cells) return [...GLOBAL_AC_COLUMNS];
  return GLOBAL_AC_COLUMNS.filter((column) => !cellDischarged(cells[column]));
}

export function isRowActivatable(
  rowId: string,
  register: Readonly<Record<string, RowCells>> = ALUMNI_OUTCOMES_REGISTER,
): boolean {
  return rowActivationBlockers(rowId, register).length === 0;
}
