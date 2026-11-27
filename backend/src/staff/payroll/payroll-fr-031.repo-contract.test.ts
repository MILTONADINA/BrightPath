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
});
