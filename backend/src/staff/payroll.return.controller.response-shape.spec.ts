import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PayrollReturnController } from './payroll.return.controller';
import { payrollShapeWorld, signed } from './payroll-shape.spec-helper';
import { APPROVER } from './payroll/payroll-test-fixture';

/** INV-CONTRACT-023: a return and its replay, each with the recovery follow-up. */
describe('INV-CONTRACT-023 payroll return matches its published DTO', () => {
  it('recordReturn: first return and replay', async () => {
    const f = await payrollShapeWorld();
    try {
      await f.pay();
      const instructionId = `${f.runId}:e1111111-1111-4111-8111-111111111111`;
      const dto = {
        returnId: 'ret-shape-1',
        instructionId,
        ...signed(`return:ret-shape-1:${instructionId}`, 'bank-return-shape-1'),
      };
      const first = await f.returns.recordReturn(f.req(APPROVER), f.runId, dto);
      const replay = await f.returns.recordReturn(
        f.req(APPROVER),
        f.runId,
        dto,
      );
      expect(first.recovery).not.toBeNull();
      expect(replay.replay).toBe(true);
      for (const body of [first, replay]) {
        expect(
          routeResponseMismatches(
            PayrollReturnController,
            'recordReturn',
            body,
          ),
        ).toEqual([]);
      }
    } finally {
      f.restoreEnv();
    }
  });
});
