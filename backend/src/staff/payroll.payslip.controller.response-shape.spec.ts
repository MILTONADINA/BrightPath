import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PayrollPayslipController } from './payroll.payslip.controller';
import { payrollShapeWorld } from './payroll-shape.spec-helper';
import { APPROVER, EMP1_USER } from './payroll/payroll-test-fixture';

/** INV-CONTRACT-023: the payslip returned to the employee or a payroll grant. */
describe('INV-CONTRACT-023 payroll payslip matches its published DTO', () => {
  it('payslip: read by the employee and by the approver', async () => {
    const f = await payrollShapeWorld();
    try {
      const own = await f.payslips.payslip(
        f.req(EMP1_USER),
        f.runId,
        'e1111111-1111-4111-8111-111111111111',
      );
      const granted = await f.payslips.payslip(
        f.req(APPROVER),
        f.runId,
        'e2222222-2222-4222-8222-222222222222',
      );
      for (const body of [own, granted]) {
        expect(
          routeResponseMismatches(PayrollPayslipController, 'payslip', body),
        ).toEqual([]);
      }
    } finally {
      f.restoreEnv();
    }
  });
});
