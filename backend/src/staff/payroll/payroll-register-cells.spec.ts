import { PAYROLL_REGISTER_CELLS } from './payroll-register-cells.generated';
import { payrollRegisterBlockers } from './payroll-register-gate';

describe('payroll register cells are generated, never read at runtime (FR-031)', () => {
  it('FR-031: the gate reads the generated module, so a committed PENDING cell still blocks activation', () => {
    const payroll = PAYROLL_REGISTER_CELLS.filter((row) =>
      row.requirement_id.startsWith('BP-PAYROLL-'),
    );
    expect(payroll.length).toBe(16);
    expect(payrollRegisterBlockers()).toContain(
      'BP-PAYROLL-POLICY-001:BP_GLOBAL_AC_001',
    );
  });
});
