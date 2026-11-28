import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PayrollController } from './payroll.controller';
import {
  createPayrollFixture,
  createRunDto,
  PREPARER,
} from './payroll/payroll-test-fixture';

/** INV-CONTRACT-023: freezing returns the run summary; calculating adds lines and non-effects. */
describe('INV-CONTRACT-023 payroll run responses match their published DTOs', () => {
  it('createRun and calculate: first calculation and its replay', async () => {
    const f = await createPayrollFixture();
    try {
      const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
      expect(run.calculationDigest).toBeNull();
      expect(
        routeResponseMismatches(PayrollController, 'createRun', run),
      ).toEqual([]);
      const first = await f.controller.calculate(f.req(PREPARER), run.runId);
      const replay = await f.controller.calculate(f.req(PREPARER), run.runId);
      expect(first.result.lines.length).toBeGreaterThan(0);
      for (const body of [first, replay]) {
        expect(
          routeResponseMismatches(PayrollController, 'calculate', body),
        ).toEqual([]);
      }
    } finally {
      f.restoreEnv();
    }
  });
});
