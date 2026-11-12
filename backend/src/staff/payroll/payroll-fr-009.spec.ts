import { HttpException } from '@nestjs/common';
import { sandboxEvidenceSignature } from './payroll-evidence';
import { sha256Text } from './payroll-digest';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  EMP1_USER,
  PayrollFixture,
  PREPARER,
  INITIATE_BODY,
} from './payroll-test-fixture';

const SANDBOX_SIGNER = 'sandbox-test-key';
const PARTIAL_BATCH = 'batch-fr-009-partial';
const PARTIAL_EVIDENCE = 'bank-ack-fr-009';

/** Returns the stable refusal status and code carried in an HTTP exception. */
async function refusalOf(fn: () => unknown): Promise<{ status: number; code?: string }> {
  try {
    await fn();
  } catch (err) {
    if (err instanceof HttpException) {
      const body = err.getResponse() as { code?: string };
      return { status: err.getStatus(), code: body.code };
    }
    throw err;
  }
  throw new Error('expected a refusal');
}

describe('US-29.4: payslips and bank exports are scoped documents, never proof of payment (FR-009)', () => {
  let f: PayrollFixture;
  let runId: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    runId = run.runId;
    await f.controller.calculate(f.req(PREPARER), runId);
  });

  afterEach(() => f.restoreEnv());

  it('FR-009: only an approved snapshot yields a payslip or bank export; the payslip is content-addressed and stable on re-read', async () => {
    expect(
      await refusalOf(() => f.payslips.payslip(f.req(EMP1_USER), runId, 'emp-1')),
    ).toEqual({ status: 404, code: 'NOT_FOUND' });
    expect(
      await refusalOf(() => f.exports.generateBankFile(f.actor(APPROVER), runId)),
    ).toEqual({ status: 409, code: 'payroll.approval_stale' });

    await f.controller.approve(f.req(APPROVER), runId);
    const slip = await f.payslips.payslip(f.req(EMP1_USER), runId, 'emp-1');
    expect(slip.contentDigest).toMatch(/^sha256:/);
    expect(await f.payslips.payslip(f.req(EMP1_USER), runId, 'emp-1')).toEqual(slip);

    const meta = await f.exports.generateBankFile(f.actor(APPROVER), runId);
    const retrieved = await f.exports.retrieveBankFile(
      f.actor(APPROVER),
      runId,
      meta.exportId,
      'payroll.bank_file',
    );
    expect(sha256Text(retrieved.bytes)).toBe(meta.contentDigest);
  });

  it('FR-009: a partial bank acknowledgement accepts only the listed payee; the omitted payee stays indeterminate and no wage is marked paid', async () => {
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(f.req(APPROVER), runId, INITIATE_BODY);
    const listed = [`${runId}:emp-1`];

    const summary = await f.controller.acceptBatch(f.req(APPROVER), runId, {
      batchId: PARTIAL_BATCH,
      evidenceRef: PARTIAL_EVIDENCE,
      environment: 'SANDBOX',
      acceptedInstructionIds: listed,
      signature: sandboxEvidenceSignature(SANDBOX_SIGNER, {
        batchId: PARTIAL_BATCH,
        evidenceRef: PARTIAL_EVIDENCE,
        environment: 'SANDBOX',
        acceptedInstructionIds: listed,
      }),
    });

    const state = (employeeId: string) =>
      summary.instructions.find((i) => i.employeeId === employeeId)?.state;
    expect(state('emp-1')).toBe('ACCEPTED');
    expect(state('emp-2')).toBe('INDETERMINATE');
    for (const total of summary.currencies) {
      expect(total.settled).toMatch(/^0(\.0+)?$/);
    }
    const emp1Amount = summary.instructions.find(
      (i) => i.employeeId === 'emp-1',
    )?.amount;
    expect(summary.currencies[0]?.accepted).toBe(emp1Amount);
  });

  it('FR-009: a signed partial acknowledgement cannot be widened or stripped after authentication', async () => {
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(f.req(APPROVER), runId, INITIATE_BODY);
    const listed = [`${runId}:emp-1`];
    const signature = sandboxEvidenceSignature(SANDBOX_SIGNER, {
      batchId: PARTIAL_BATCH,
      evidenceRef: PARTIAL_EVIDENCE,
      environment: 'SANDBOX',
      acceptedInstructionIds: listed,
    });

    expect(
      await refusalOf(() =>
        f.controller.acceptBatch(f.req(APPROVER), runId, {
          batchId: PARTIAL_BATCH,
          evidenceRef: PARTIAL_EVIDENCE,
          environment: 'SANDBOX',
          acceptedInstructionIds: [`${runId}:emp-1`, `${runId}:emp-2`],
          signature,
        }),
      ),
    ).toEqual({
      status: 422,
      code: 'payroll.provider_evidence_unauthenticated',
    });
    expect(
      await refusalOf(() =>
        f.controller.acceptBatch(f.req(APPROVER), runId, {
          batchId: PARTIAL_BATCH,
          evidenceRef: PARTIAL_EVIDENCE,
          environment: 'SANDBOX',
          signature,
        }),
      ),
    ).toEqual({
      status: 422,
      code: 'payroll.provider_evidence_unauthenticated',
    });
    expect(
      (await f.controller
        .paymentSummary(f.req(APPROVER), runId))
        .instructions.every((i) => i.state === 'INSTRUCTED'),
    ).toBe(true);
  });

  it('FR-009: a partial acknowledgement naming an instruction outside the batch is refused', async () => {
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(f.req(APPROVER), runId, INITIATE_BODY);
    const listed = [`${runId}:emp-404`];

    expect(
      await refusalOf(() =>
        f.controller.acceptBatch(f.req(APPROVER), runId, {
          batchId: PARTIAL_BATCH,
          evidenceRef: PARTIAL_EVIDENCE,
          environment: 'SANDBOX',
          acceptedInstructionIds: listed,
          signature: sandboxEvidenceSignature(SANDBOX_SIGNER, {
            batchId: PARTIAL_BATCH,
            evidenceRef: PARTIAL_EVIDENCE,
            environment: 'SANDBOX',
            acceptedInstructionIds: listed,
          }),
        }),
      ),
    ).toEqual({ status: 422, code: 'payroll.batch_ack_unknown_instruction' });
  });
});
