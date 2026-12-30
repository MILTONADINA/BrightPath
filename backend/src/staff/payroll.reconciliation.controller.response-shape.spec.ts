import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PayrollReconciliationController } from './payroll.reconciliation.controller';
import {
  payrollShapeWorld,
  RECONCILER,
  signed,
} from './payroll-shape.spec-helper';
import { APPROVER } from './payroll/payroll-test-fixture';

/** INV-CONTRACT-023: a settlement reconciled from authenticated evidence, and its replay. */
describe('INV-CONTRACT-023 payroll reconciliation matches its published DTO', () => {
  it('record: first reconciliation and replay', async () => {
    const f = await payrollShapeWorld();
    try {
      await f.pay();
      const summary = await f.controller.paymentSummary(
        f.req(APPROVER),
        f.runId,
      );
      const instructionId = `${f.runId}:e2222222-2222-4222-8222-222222222222`;
      const amount = summary.instructions.find(
        (i) => i.employeeId === 'e2222222-2222-4222-8222-222222222222',
      )?.amount;
      if (!amount)
        throw new Error(
          'no instruction for e2222222-2222-4222-8222-222222222222',
        );
      const batch = `SETTLEMENT|pev-shape|${instructionId}|${amount}|ZAR`;
      await f.evidence.ingest(f.actor(APPROVER), f.runId, {
        evidenceId: 'pev-shape',
        instructionId,
        kind: 'SETTLEMENT',
        amount,
        currency: 'ZAR',
        ...signed(batch, 'bank-pev-shape'),
      });
      const dto = {
        reconciliationId: 'rec-shape',
        runId: f.runId,
        instructionId,
        providerEvidenceId: 'pev-shape',
        outcome: 'SETTLED' as const,
      };
      const first = await f.reconciliation.record(f.req(RECONCILER), dto);
      const replay = await f.reconciliation.record(f.req(RECONCILER), dto);
      expect(replay.replay).toBe(true);
      for (const body of [first, replay]) {
        expect(
          routeResponseMismatches(
            PayrollReconciliationController,
            'record',
            body,
          ),
        ).toEqual([]);
      }
    } finally {
      f.restoreEnv();
    }
  });
});
