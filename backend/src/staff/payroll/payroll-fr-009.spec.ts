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
async function refusalOf(
  fn: () => unknown,
): Promise<{ status: number; code?: string }> {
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
      await refusalOf(() =>
        f.payslips.payslip(
          f.req(EMP1_USER),
          runId,
          'e1111111-1111-4111-8111-111111111111',
        ),
      ),
    ).toEqual({ status: 404, code: 'NOT_FOUND' });
    expect(
      await refusalOf(() =>
        f.exports.generateBankFile(f.actor(APPROVER), runId),
      ),
    ).toEqual({ status: 409, code: 'payroll.approval_stale' });

    await f.controller.approve(f.req(APPROVER), runId);
    const slip = await f.payslips.payslip(
      f.req(EMP1_USER),
      runId,
      'e1111111-1111-4111-8111-111111111111',
    );
    expect(slip.contentDigest).toMatch(/^sha256:/);
    expect(
      await f.payslips.payslip(
        f.req(EMP1_USER),
        runId,
        'e1111111-1111-4111-8111-111111111111',
      ),
    ).toEqual(slip);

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
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
    const listed = [`${runId}:e1111111-1111-4111-8111-111111111111`];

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
    expect(state('e1111111-1111-4111-8111-111111111111')).toBe('ACCEPTED');
    expect(state('e2222222-2222-4222-8222-222222222222')).toBe('INDETERMINATE');
    for (const total of summary.currencies) {
      expect(total.settled).toMatch(/^0(\.0+)?$/);
    }
    const emp1Amount = summary.instructions.find(
      (i) => i.employeeId === 'e1111111-1111-4111-8111-111111111111',
    )?.amount;
    expect(summary.currencies[0]?.accepted).toBe(emp1Amount);
  });

  it('FR-009: a signed partial acknowledgement cannot be widened or stripped after authentication', async () => {
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
    const listed = [`${runId}:e1111111-1111-4111-8111-111111111111`];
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
          acceptedInstructionIds: [
            `${runId}:e1111111-1111-4111-8111-111111111111`,
            `${runId}:e2222222-2222-4222-8222-222222222222`,
          ],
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
      (
        await f.controller.paymentSummary(f.req(APPROVER), runId)
      ).instructions.every((i) => i.state === 'INSTRUCTED'),
    ).toBe(true);
  });

  it('FR-009: a partial acknowledgement naming an instruction outside the batch is refused', async () => {
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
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

  it('BP-PAYROLL-DOCUMENT-001 refuses to issue payslips once a source change invalidates the approval', async () => {
    await f.controller.approve(f.req(APPROVER), runId);
    const changed = createRunDto().members;
    changed[0].base.amount = '1100.00';
    await f.controller.sourceChange(f.req(PREPARER), runId, {
      members: changed,
    });

    expect(
      await refusalOf(() =>
        f.documents.issue(f.req(APPROVER), runId, {
          intentId: 'intent-docs-invalidated',
        }),
      ),
    ).toEqual({ status: 409, code: 'PAYROLL.PAYSLIP.NOT_ISSUABLE' });
    expect(f.db.__tables.payroll_payslips).toEqual([]);
  });

  it('BP-PAYROLL-DOCUMENT-001 issues content-addressed documents only from an approved snapshot and settles nothing', async () => {
    // No approved snapshot: the payslip is not issuable and nothing is written.
    expect(
      await refusalOf(() =>
        f.documents.issue(f.req(APPROVER), runId, {
          intentId: 'intent-docs-fr-009',
        }),
      ),
    ).toEqual({ status: 409, code: 'PAYROLL.PAYSLIP.NOT_ISSUABLE' });
    expect(f.db.__tables.payroll_payslips).toEqual([]);

    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );

    const issued = await f.documents.issue(f.req(APPROVER), runId, {
      intentId: 'intent-docs-fr-009',
    });
    expect(issued).toMatchObject({ runId, runVersion: 1, issued: 2 });
    expect(issued.payslips.map((p) => p.employeeId).sort()).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);
    const digests = issued.payslips.map((p) => p.contentDigest);
    for (const digest of digests) expect(digest).toMatch(/^sha256:/);
    // Each employee's document is addressed by its own content.
    expect(new Set(digests).size).toBe(2);

    // Replaying the same intent returns the same documents and issues nothing new.
    const again = await f.documents.issue(f.req(APPROVER), runId, {
      intentId: 'intent-docs-fr-009',
    });
    expect(again.issued).toBe(0);
    expect(again.payslips.map((p) => p.contentDigest)).toEqual(digests);
    expect(f.db.__tables.payroll_payslips).toHaveLength(2);

    // Asking for a bank export after that settles nothing either.
    // D29-PERIOD-ONCE-005: an instructed period gets no file.
    expect(
      await refusalOf(() =>
        f.exports.generateBankFile(
          f.actor(APPROVER),
          runId,
          'intent-export-fr-009',
        ),
      ),
    ).toMatchObject({ code: 'payroll.period_already_instructed' });
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(summary.instructions).toHaveLength(2);
    expect(summary.instructions.every((i) => i.state === 'INSTRUCTED')).toBe(
      true,
    );
    expect(f.db.__tables.payroll_settlements).toHaveLength(0);
  });
});
