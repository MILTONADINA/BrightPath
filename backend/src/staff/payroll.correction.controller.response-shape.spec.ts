import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PayrollCorrectionController } from './payroll.correction.controller';
import { payrollShapeWorld } from './payroll-shape.spec-helper';
import { APPROVER, PREPARER } from './payroll/payroll-test-fixture';

/**
 * INV-CONTRACT-023: a correction version (written, replayed, and re-read from
 * the durable rows after a separate approval) with its headroom.
 * `approveCorrection` is not proved here: it documents 200 but, as a POST with
 * no @HttpCode, sends 201, so its status needs an owner decision first.
 */
describe('INV-CONTRACT-023 payroll correction matches its published DTO', () => {
  it('correct: first version, replay, and a chained version after approval', async () => {
    const f = await payrollShapeWorld();
    try {
      const dto = {
        intentId: 'intent-shape-correction',
        kind: 'OFF_CYCLE' as const,
        deltaNet: '5.00',
      };
      const first = await f.corrections.correct(f.req(PREPARER), f.runId, dto);
      const replay = await f.corrections.correct(f.req(PREPARER), f.runId, dto);
      await f.corrections.approveCorrection(
        f.req(APPROVER),
        f.runId,
        dto.intentId,
      );
      const replayAfterApproval = await f.corrections.correct(
        f.req(PREPARER),
        f.runId,
        dto,
      );
      expect(replayAfterApproval.version.approverId).toBe(APPROVER);
      const chained = await f.corrections.correct(f.req(PREPARER), f.runId, {
        ...dto,
        intentId: 'intent-shape-correction-2',
      });
      for (const body of [first, replay, replayAfterApproval, chained]) {
        expect(
          routeResponseMismatches(PayrollCorrectionController, 'correct', body),
        ).toEqual([]);
      }
    } finally {
      f.restoreEnv();
    }
  });
});
