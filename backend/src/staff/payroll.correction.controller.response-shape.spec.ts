import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PayrollCorrectionController } from './payroll.correction.controller';
import { payrollShapeWorld } from './payroll-shape.spec-helper';
import { APPROVER, PREPARER } from './payroll/payroll-test-fixture';

/**
 * INV-CONTRACT-023: a correction version (written, replayed, and re-read from
 * the durable rows after a separate approval) with its headroom, and the
 * approval of a correction (first approval and its replay). The approval is
 * a POST with no @HttpCode, so Nest sends 201, and 201 is what it documents.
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

  it('approveCorrection: the approved version and its replay', async () => {
    const f = await payrollShapeWorld();
    try {
      const dto = {
        intentId: 'intent-shape-approval',
        kind: 'OFF_CYCLE' as const,
        deltaNet: '5.00',
      };
      await f.corrections.correct(f.req(PREPARER), f.runId, dto);
      const approve = () =>
        f.corrections.approveCorrection(f.req(APPROVER), f.runId, dto.intentId);
      const first = await approve();
      const replay = await approve();
      expect([first.replay, replay.replay]).toEqual([false, true]);
      expect(first.version.approverId).toBe(APPROVER);
      for (const body of [first, replay]) {
        expect(
          routeResponseMismatches(
            PayrollCorrectionController,
            'approveCorrection',
            body,
          ),
        ).toEqual([]);
      }
    } finally {
      f.restoreEnv();
    }
  });

  it('approveCorrection: documents the 201 Nest sends for a POST without @HttpCode', () => {
    const method = PayrollCorrectionController.prototype.approveCorrection;
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, method)).toBeUndefined();
    const statuses = Object.keys(
      (Reflect.getMetadata('swagger/apiResponse', method) ?? {}) as Record<
        string,
        unknown
      >,
    );
    expect(statuses.filter((status) => /^2\d\d$/.test(status))).toEqual([
      '201',
    ]);
  });
});
