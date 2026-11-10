import { UnprocessableEntityException } from '@nestjs/common';
import { sandboxEvidenceSignature } from './payroll-evidence';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
  INITIATE_BODY,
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
    const run = f.controller.createRun(f.req(PREPARER), createRunDto());
    runId = run.runId;
    f.controller.calculate(f.req(PREPARER), runId);
    f.controller.approve(f.req(APPROVER), runId);
    f.controller.createInstructions(f.req(APPROVER), runId, INITIATE_BODY);
    f.controller.acceptBatch(
      f.req(APPROVER),
      runId,
      signed('batch-2026-11-a', 'bank-ack-1'),
    );
  });

  afterEach(() => f.restoreEnv());

  it('FR-020: a return opens the employee-safe recovery and the returned wage is not repaid', () => {
    const emp1 = `${runId}:emp-1`;
    // Before the return no recovery is triggered.
    expect(
      f.controller.paymentSummary(f.req(APPROVER), runId).instructions,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ employeeId: 'emp-1', state: 'ACCEPTED' }),
      ]),
    );

    const returned = f.returns.recordReturn(f.req(APPROVER), runId, {
      returnId: 'ret-1',
      instructionId: emp1,
      evidenceRef: 'bank-return-1',
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(KEY, {
        batchId: 'return:ret-1',
        evidenceRef: 'bank-return-1',
        environment: 'SANDBOX',
      }),
    });
    expect(returned.recovery).toEqual({
      action: 'EMPLOYEE_SAFE_RECOVERY',
      employeeId: 'emp-1',
      instructionId: emp1,
    });

    // A replayed return still reports the same recovery; nothing new is created.
    const replay = f.returns.recordReturn(f.req(APPROVER), runId, {
      returnId: 'ret-1',
      instructionId: emp1,
      evidenceRef: 'bank-return-1',
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(KEY, {
        batchId: 'return:ret-1',
        evidenceRef: 'bank-return-1',
        environment: 'SANDBOX',
      }),
    });
    expect(replay.recovery).toEqual(returned.recovery);

    // No blind re-instruction: the returned employee's instruction is not reissued.
    expect(
      f.controller.createInstructions(f.req(APPROVER), runId, INITIATE_BODY),
    ).toEqual({
      created: 0,
      instructions: 2,
    });
  });

  it('FR-020: a refused, unsigned return triggers no recovery and leaves the accepted instruction in place', () => {
    const emp2 = `${runId}:emp-2`;
    expect(() =>
      f.returns.recordReturn(f.req(APPROVER), runId, {
        returnId: 'ret-x',
        instructionId: emp2,
        evidenceRef: 'bank-return-x',
        environment: 'SANDBOX',
        signature: 'deadbeef',
      }),
    ).toThrow(UnprocessableEntityException);
    expect(
      f.controller.paymentSummary(f.req(APPROVER), runId).instructions,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ employeeId: 'emp-2', state: 'ACCEPTED' }),
      ]),
    );
  });
});
