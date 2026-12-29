import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PayrollReturnController } from './payroll.return.controller';
import { payrollShapeWorld, signed } from './payroll-shape.spec-helper';
import { APPROVER, returnStatement } from './payroll/payroll-test-fixture';

/** INV-CONTRACT-023: a return and its replay, with the recovery follow-up. */
describe('INV-CONTRACT-023 payroll return matches its published DTO', () => {
  it('recordReturn: first return and replay', async () => {
    const f = await payrollShapeWorld();
    try {
      await f.pay();
      const instructionId = `${f.runId}:e1111111-1111-4111-8111-111111111111`;
      const dto = {
        returnId: 'ret-shape-1',
        instructionId,
        ...signed(
          returnStatement(f.db, 'ret-shape-1', instructionId),
          'bank-return-shape-1',
        ),
      };
      const first = await f.returns.recordReturn(f.req(APPROVER), f.runId, dto);
      await expect(
        f.returns.recordReturn(f.req(APPROVER), f.runId, dto),
      ).rejects.toMatchObject({
        response: { code: 'payroll.return_already_applied' },
      });
      expect(first.recovery).not.toBeNull();
      expect(
        routeResponseMismatches(PayrollReturnController, 'recordReturn', first),
      ).toEqual([]);
    } finally {
      f.restoreEnv();
    }
  });
});
