import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * FR-008 (BP-GLOBAL-AC-013): every feature-24 requirement carries exactly one explicit
 * applicability cell per global criterion, and a PENDING cell blocks activation.
 * Source of truth: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv. The cells below are
 * the spec's own table (features/feature-24-locale-policy.md, Global acceptance
 * applicability); the test fails if the register drifts from that table.
 */

const REGISTER = join(
  __dirname,
  '..',
  '..',
  '..',
  'docs',
  'product',
  'PRODUCT_REQUIREMENT_REGISTER.csv',
);

type Cell = 'APPLIES' | 'PENDING' | 'N/A';

function loadRegister(): { header: string[]; rows: Map<string, string[]> } {
  const lines = readFileSync(REGISTER, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.length > 0);
  const header = lines[0].split(',');
  const rows = new Map<string, string[]>();
  for (const line of lines.slice(1)) {
    const cells = line.split(',');
    expect(cells.length).toBe(header.length);
    rows.set(cells[header.indexOf('requirement_id')], cells);
  }
  return { header, rows };
}

/** Returns the 13 BP-GLOBAL-AC-001..013 cells of one requirement, in order. */
function globalCells(requirementId: string): Cell[] {
  const { header, rows } = loadRegister();
  const row = rows.get(requirementId);
  if (!row)
    throw new Error(`requirement ${requirementId} is not in the register`);
  return Array.from({ length: 13 }, (_, i) => {
    const column = `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`;
    return row[header.indexOf(column)] as Cell;
  });
}

/** Activation is refused while any global cell is PENDING (BP-GLOBAL-AC-013). */
function activatable(cells: Cell[]): boolean {
  return cells.every((c) => c === 'APPLIES' || c === 'N/A');
}

const listA = [
  'BP-ACADEMIC-LEVEL-001',
  'BP-ACADEMIC-SUBJECT-001',
  'BP-RIGHTS-ERASE-001',
  'BP-RIGHTS-INTAKE-001',
];

describe('FR-008 applicability of feature-24 requirements (BP-GLOBAL-AC-013)', () => {
  it('FR-008: the level and subject rows carry APPLIES for 001..004 and 007..013 and PENDING for 005..006', () => {
    const expected: Cell[] = [
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'PENDING',
      'PENDING',
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'APPLIES',
    ];
    expect(globalCells('BP-ACADEMIC-LEVEL-001')).toEqual(expected);
    expect(globalCells('BP-ACADEMIC-SUBJECT-001')).toEqual(expected);
  });

  it('FR-008: the rights rows carry the same 001..013 pattern as the spec table', () => {
    const expected: Cell[] = [
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'PENDING',
      'PENDING',
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'APPLIES',
      'APPLIES',
    ];
    expect(globalCells('BP-RIGHTS-ERASE-001')).toEqual(expected);
    expect(globalCells('BP-RIGHTS-INTAKE-001')).toEqual(expected);
  });

  it('FR-008: the safeguarding control prerequisite applies only to 013 and is PENDING for 001..012', () => {
    const expected: Cell[] = [...Array(12).fill('PENDING'), 'APPLIES'];
    expect(globalCells('BP-SAFEGUARDING-DOMAIN-BOUNDARY-001')).toEqual(
      expected,
    );
  });

  it('FR-008: a PENDING cell blocks activation of the row (the level and subject rows are not activatable yet)', () => {
    expect(activatable(globalCells('BP-ACADEMIC-LEVEL-001'))).toBe(false);
    expect(activatable(globalCells('BP-ACADEMIC-SUBJECT-001'))).toBe(false);
    const allApplies: Cell[] = ['APPLIES', 'APPLIES'];
    expect(activatable(allApplies)).toBe(true);
  });

  it('FR-008: every feature-24 owned row has exactly one cell per criterion and no empty cell', () => {
    for (const id of [...listA, 'BP-SAFEGUARDING-DOMAIN-BOUNDARY-001']) {
      const cells = globalCells(id);
      expect(cells).toHaveLength(13);
      for (const c of cells) expect(['APPLIES', 'PENDING', 'N/A']).toContain(c);
    }
  });
});
