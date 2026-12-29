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
const ACCEPT_BATCH = 'batch-2026-11-a';

function acceptance(environment: 'SANDBOX' | 'LIVE' = 'SANDBOX') {
  const evidenceRef = 'bank-ack-1';
  return {
    batchId: ACCEPT_BATCH,
    evidenceRef,
    environment,
    signature: sandboxEvidenceSignature(KEY, {
      batchId: ACCEPT_BATCH,
      evidenceRef,
      environment,
    }),
  };
}

function ret(
  f: PayrollFixture,
  returnId: string,
  instructionId: string,
  environment: 'SANDBOX' | 'LIVE' = 'SANDBOX',
  evidenceRef = `bank-return-${returnId}`,
) {
  return {
    returnId,
    instructionId,
    evidenceRef,
    environment,
    signature: sandboxEvidenceSignature(KEY, {
      batchId: returnStatement(f.db, returnId, instructionId),
      evidenceRef,
      environment,
    }),
  };
}

describe('authenticated returns are recorded as new exact facts (FR-019)', () => {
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
    await f.controller.acceptBatch(f.req(APPROVER), runId, acceptance());
  });

  afterEach(() => f.restoreEnv());

  it('FR-019: an authenticated return appends a RETURN fact, keeps the acceptance history and charges no other payee', async () => {
    const emp1 = `${runId}:e1111111-1111-4111-8111-111111111111`;

    const recorded = await f.returns.recordReturn(
      f.req(APPROVER),
      runId,
      ret(f, 'ret-1', emp1),
    );
    expect(recorded).toMatchObject({
      instructionId: emp1,
      replay: false,
      state: 'RETURNED',
      // ACCEPTANCE then RETURN: the original history is not erased.
      // FR-016: the provider initiation attempt is the first fact, then acceptance and return.
      facts: 4, // pre-attempt, initiation outcome, acceptance, return
      recovery: {
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        instructionId: emp1,
      },
    });

    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(summary.instructions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          employeeId: 'e1111111-1111-4111-8111-111111111111',
          state: 'RETURNED',
        }),
        expect.objectContaining({
          employeeId: 'e2222222-2222-4222-8222-222222222222',
          state: 'ACCEPTED',
        }),
      ]),
    );
  });

  it('FR-019: replay of the same return conserves value and records nothing twice', async () => {
    const emp1 = `${runId}:e1111111-1111-4111-8111-111111111111`;
    const first = await f.returns.recordReturn(
      f.req(APPROVER),
      runId,
      ret(f, 'ret-1', emp1),
    );
    const factsAfter = f.db.__tables.payroll_instruction_facts.length;
    await expect(
      f.returns.recordReturn(f.req(APPROVER), runId, ret(f, 'ret-1', emp1)),
    ).rejects.toMatchObject({
      response: { code: 'payroll.return_already_applied' },
    });

    expect(first.facts).toBe(4);
    expect(f.db.__tables.payroll_instruction_facts).toHaveLength(factsAfter);
    expect(
      (await f.controller.paymentSummary(f.req(APPROVER), runId)).currencies,
    ).toEqual([expect.objectContaining({ currency: 'ZAR' })]);
  });

  it('FR-019: unsigned, wrong-environment and unknown-instruction returns are refused without a fact', async () => {
    const emp2 = `${runId}:e2222222-2222-4222-8222-222222222222`;

    await expect(
      f.returns.recordReturn(f.req(APPROVER), runId, {
        ...ret(f, 'ret-2', emp2),
        signature: 'deadbeef',
      }),
    ).rejects.toThrow(UnprocessableEntityException);
    await expect(
      f.returns.recordReturn(
        f.req(APPROVER),
        runId,
        ret(f, 'ret-3', emp2, 'LIVE'),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    await expect(
      f.returns.recordReturn(
        f.req(APPROVER),
        runId,
        ret(f, 'ret-4', `${runId}:emp-404`),
      ),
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
