import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PayrollAggregateController } from './payroll.aggregate.controller';
import { payrollShapeWorld } from './payroll-shape.spec-helper';
import { APPROVER, PAYROLL_ENV } from './payroll/payroll-test-fixture';

/** INV-CONTRACT-023: an aggregate is served with totals or suppressed with a reason. */
describe('INV-CONTRACT-023 payroll aggregate matches its published DTO', () => {
  it.each([
    ['served', '2', 'OK'],
    ['suppressed', '5', 'SUPPRESSED'],
  ])('aggregate: %s', async (_case, threshold, status) => {
    const f = await payrollShapeWorld({
      ...PAYROLL_ENV,
      PAYROLL_DISCLOSURE_MIN_COHORT: threshold,
    });
    try {
      const body = await f.aggregates.aggregate(f.req(APPROVER), f.runId, {
        purpose: 'payroll',
      });
      expect(body.status).toBe(status);
      expect(
        routeResponseMismatches(PayrollAggregateController, 'aggregate', body),
      ).toEqual([]);
    } finally {
      f.restoreEnv();
    }
  });
});
