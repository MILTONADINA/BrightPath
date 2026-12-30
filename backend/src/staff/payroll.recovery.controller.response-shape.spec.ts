import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PayrollRecoveryController } from './payroll.recovery.controller';
import { payrollShapeWorld } from './payroll-shape.spec-helper';
import { RECOVERY } from './payroll/payroll-test-fixture';

/** INV-CONTRACT-023: the restricted recovery view before and after initiation. */
describe('INV-CONTRACT-023 payroll recovery view matches its published DTO', () => {
  it('instructionStates: no instructions, then initiated instructions', async () => {
    const f = await payrollShapeWorld();
    try {
      const before = await f.recovery.instructionStates(
        f.req(RECOVERY),
        f.runId,
      );
      await f.pay();
      const after = await f.recovery.instructionStates(
        f.req(RECOVERY),
        f.runId,
      );
      expect(before.instructions).toEqual([]);
      expect(after.instructions.length).toBeGreaterThan(0);
      for (const body of [before, after]) {
        expect(
          routeResponseMismatches(
            PayrollRecoveryController,
            'instructionStates',
            body,
          ),
        ).toEqual([]);
      }
    } finally {
      f.restoreEnv();
    }
  });
});
