import { UnprocessableEntityException } from '@nestjs/common';
import { sandboxEvidenceSignature } from './payroll-evidence';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
  INITIATE_BODY,
  returnStatement,
} from './payroll-test-fixture';

const KEY = 'sandbox-test-key';

function signed(batchId: string, evidenceRef: string) {
  return {
    batchId,
    evidenceRef,
    environment: 'SANDBOX' as const,
    signature: sandboxEvidenceSignature(KEY, {
      batchId,
      evidenceRef,
      environment: 'SANDBOX',
    }),
  };
}

describe('a return triggers the declared employee-safe recovery (FR-020)', () => {
  let f: PayrollFixture;
  let runId: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    runId = run.runId;
    await f.controller.calculate(f.req(PREPARER), runId);
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
    await f.controller.acceptBatch(
      f.req(APPROVER),
      runId,
      signed('batch-2026-11-a', 'bank-ack-1'),
    );
  });

  afterEach(() => f.restoreEnv());

  it('FR-020: a return opens the employee-safe recovery and the returned wage is not repaid', async () => {
    const emp1 = `${runId}:e1111111-1111-4111-8111-111111111111`;
    // Before the return no recovery is triggered.
    expect(
      (await f.controller.paymentSummary(f.req(APPROVER), runId)).instructions,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          employeeId: 'e1111111-1111-4111-8111-111111111111',
          state: 'ACCEPTED',
        }),
      ]),
    );

    const returned = await f.returns.recordReturn(f.req(APPROVER), runId, {
      returnId: 'ret-1',
      instructionId: emp1,
      evidenceRef: 'bank-return-1',
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(KEY, {
        batchId: returnStatement(f.db, 'ret-1', emp1),
        evidenceRef: 'bank-return-1',
        environment: 'SANDBOX',
      }),
    });
    expect(returned.recovery).toEqual({
      action: 'EMPLOYEE_SAFE_RECOVERY',
      employeeId: 'e1111111-1111-4111-8111-111111111111',
      instructionId: emp1,
    });

    // A replayed return is refused; nothing new is created.
    await expect(
      f.returns.recordReturn(f.req(APPROVER), runId, {
        returnId: 'ret-1',
        instructionId: emp1,
        evidenceRef: 'bank-return-1',
        environment: 'SANDBOX',
        signature: sandboxEvidenceSignature(KEY, {
          batchId: returnStatement(f.db, 'ret-1', emp1),
          evidenceRef: 'bank-return-1',
          environment: 'SANDBOX',
        }),
      }),
    ).rejects.toMatchObject({
      response: { code: 'payroll.return_already_applied' },
    });

    // No blind re-instruction: the returned employee's instruction is not reissued.
    expect(
      await f.controller.createInstructions(
        f.req(APPROVER),
        runId,
        INITIATE_BODY,
      ),
    ).toEqual({
      created: 0,
      instructions: 2,
    });
  });

  it('FR-020: a refused, unsigned return triggers no recovery and leaves the accepted instruction in place', async () => {
    const emp2 = `${runId}:e2222222-2222-4222-8222-222222222222`;
    await expect(
      f.returns.recordReturn(f.req(APPROVER), runId, {
        returnId: 'ret-x',
        instructionId: emp2,
        evidenceRef: 'bank-return-x',
        environment: 'SANDBOX',
        signature: 'deadbeef',
      }),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(
      (await f.controller.paymentSummary(f.req(APPROVER), runId)).instructions,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          employeeId: 'e2222222-2222-4222-8222-222222222222',
          state: 'ACCEPTED',
        }),
      ]),
    );
  });
});
