import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  activationBlockers,
  PAYROLL_AC_CELLS,
  PAYROLL_APPLICABILITY_CELL,
} from './payroll-register-gate';

const REGISTER = resolve(
  __dirname,
  '../../../../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);

function payrollRegisterRows(): Record<string, string>[] {
  const [header, ...lines] = readFileSync(REGISTER, 'utf8')
    .split('\n')
    .filter((line) => line.length > 0);
  const columns = header.split(',');
  return lines
    .map((line) => {
      const fields = line.split(',');
      expect(fields).toHaveLength(columns.length);
      return Object.fromEntries(columns.map((c, i) => [c, fields[i]]));
    })
    .filter((row) => row.requirement_id.startsWith('BP-PAYROLL-'));
}

const row = (cells: Record<string, string>) =>
  Object.fromEntries([
    ['requirement_id', 'BP-PAYROLL-TEST-001'],
    ...PAYROLL_AC_CELLS.map((c) => [c, 'APPLIES']),
    [PAYROLL_APPLICABILITY_CELL, 'APPLIES'],
    ...Object.entries(cells),
  ]);

describe('payroll register applicability blocks activation (FR-031)', () => {
  it('FR-031: every payroll register row blocks activation until each AC cell is APPLIES or N/A with a receipt', () => {
    const rows = payrollRegisterRows();
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r[PAYROLL_APPLICABILITY_CELL]).toBe('APPLIES');
      const blocked = activationBlockers(r);
      const pending = PAYROLL_AC_CELLS.filter(
        (c) => r[c] !== 'APPLIES' && !/^N\/A:.+$/.test(r[c]),
      );
      expect(blocked).toEqual(pending);
    }
  });

  it('FR-031: a PENDING cell blocks activation; a missing cell blocks too', () => {
    expect(activationBlockers(row({ BP_GLOBAL_AC_003: 'PENDING' }))).toEqual([
      'BP_GLOBAL_AC_003',
    ]);
    const missing = row({});
    delete missing.BP_GLOBAL_AC_007;
    expect(activationBlockers(missing)).toEqual(['BP_GLOBAL_AC_007']);
  });

  it('FR-031: an N/A cell needs a decision receipt reference; a bare N/A still blocks', () => {
    expect(
      activationBlockers(row({ BP_GLOBAL_AC_005: 'N/A:LB-06-R9-0042' })),
    ).toEqual([]);
    expect(activationBlockers(row({ BP_GLOBAL_AC_005: 'N/A:' }))).toEqual([
      'BP_GLOBAL_AC_005',
    ]);
    expect(activationBlockers(row({ BP_GLOBAL_AC_005: 'N/A' }))).toEqual([
      'BP_GLOBAL_AC_005',
    ]);
  });

  it('FR-031: applicability cell 013 must be APPLIES and every AC cell passing lets the row activate', () => {
    expect(
      activationBlockers(row({ [PAYROLL_APPLICABILITY_CELL]: 'PENDING' })),
    ).toEqual([PAYROLL_APPLICABILITY_CELL]);
    expect(activationBlockers(row({}))).toEqual([]);
  });
});
