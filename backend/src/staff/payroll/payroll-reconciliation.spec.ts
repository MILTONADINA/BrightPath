import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { sandboxEvidenceSignature } from './payroll-evidence';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
  INITIATE_BODY,
} from './payroll-test-fixture';

const RECONCILER = 'recon-1';
const SANDBOX_SIGNER = 'sandbox-test-key';

describe('payroll reconciliation cites authenticated provider evidence (FR-008, FR-017)', () => {
  let f: PayrollFixture;
  let runId: string;
  let emp1: string;
  let emp2: string;
  let amount1: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    const base = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), {
      ...base,
      grants: [
        ...base.grants,
        { principalId: RECONCILER, capabilities: ['payroll.reconcile'] },
      ],
    });
    runId = run.runId;
    await f.controller.calculate(f.req(PREPARER), runId);
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    emp1 = `${runId}:e1111111-1111-4111-8111-111111111111`;
    emp2 = `${runId}:e2222222-2222-4222-8222-222222222222`;
    const found = summary.instructions.find(
      (i) => i.employeeId === 'e1111111-1111-4111-8111-111111111111',
    );
    if (!found)
      throw new Error(
        'no instruction for e1111111-1111-4111-8111-111111111111',
      );
    amount1 = found.amount;
  });

  afterEach(() => f.restoreEnv());

  /** Adapter-only ingestion: the statement is signed as the sandbox adapter would sign it. */
  async function ingest(
    evidenceId: string,
    instructionId: string,
    kind: 'SETTLEMENT' | 'RETURN',
    amount: string,
    signer = SANDBOX_SIGNER,
  ) {
    const evidenceRef = `bank-${evidenceId}`;
    return await f.evidence.ingest(f.actor(APPROVER), runId, {
      evidenceId,
      instructionId,
      kind,
      amount,
      currency: 'ZAR',
      evidenceRef,
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(signer, {
        batchId: `${kind}|${evidenceId}|${instructionId}|${amount}|ZAR`,
        evidenceRef,
        environment: 'SANDBOX',
      }),
    });
  }

  it('FR-008: a preparer without payroll.reconcile cannot reconcile even with authenticated evidence', async () => {
    await ingest('pev-prep-1', emp1, 'SETTLEMENT', amount1);
    await expect(
      f.reconciliation.record(f.req(PREPARER), {
        reconciliationId: 'rec-prep-1',
        runId,
        instructionId: emp1,
        providerEvidenceId: 'pev-prep-1',
        outcome: 'SETTLED',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('FR-017: without an evidence row the instruction stays indeterminate and nothing is settled', async () => {
    await expect(
      f.reconciliation.record(f.req(RECONCILER), {
        reconciliationId: 'rec-none-1',
        runId,
        instructionId: emp1,
        providerEvidenceId: 'pev-absent-1',
        outcome: 'SETTLED',
      }),
    ).rejects.toThrow(UnprocessableEntityException);
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(JSON.stringify(summary)).not.toContain('SETTLED');
  });

  it('FR-017: an unauthenticated statement is stored but cannot settle the instruction', async () => {
    const row = await ingest(
      'pev-bad-1',
      emp1,
      'SETTLEMENT',
      amount1,
      'wrong-key',
    );
    expect(row.authenticated).toBe(false);
    await expect(
      f.reconciliation.record(f.req(RECONCILER), {
        reconciliationId: 'rec-bad-1',
        runId,
        instructionId: emp1,
        providerEvidenceId: 'pev-bad-1',
        outcome: 'SETTLED',
      }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('FR-008: authenticated evidence for the instruction settles it once; a retry replays', async () => {
    const row = await ingest('pev-ok-1', emp1, 'SETTLEMENT', amount1);
    expect(row.authenticated).toBe(true);
    const first = await f.reconciliation.record(f.req(RECONCILER), {
      reconciliationId: 'rec-ok-1',
      runId,
      instructionId: emp1,
      providerEvidenceId: 'pev-ok-1',
      outcome: 'SETTLED',
    });
    expect(first.replay).toBe(false);
    expect(first.state).toBe('SETTLED');
    const again = await f.reconciliation.record(f.req(RECONCILER), {
      reconciliationId: 'rec-ok-1',
      runId,
      instructionId: emp1,
      providerEvidenceId: 'pev-ok-1',
      outcome: 'SETTLED',
    });
    expect(again.replay).toBe(true);
    expect(again.state).toBe('SETTLED');
  });

  it('FR-008: the same reconciliation id with a different evidence body is refused and changes nothing', async () => {
    await ingest('pev-body-1', emp1, 'SETTLEMENT', amount1);
    await ingest('pev-body-2', emp1, 'SETTLEMENT', amount1);
    await f.reconciliation.record(f.req(RECONCILER), {
      reconciliationId: 'rec-body-1',
      runId,
      instructionId: emp1,
      providerEvidenceId: 'pev-body-1',
      outcome: 'SETTLED',
    });
    const before = JSON.stringify(
      await f.controller.paymentSummary(f.req(APPROVER), runId),
    );
    await expect(
      f.reconciliation.record(f.req(RECONCILER), {
        reconciliationId: 'rec-body-1',
        runId,
        instructionId: emp1,
        providerEvidenceId: 'pev-body-2',
        outcome: 'SETTLED',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      JSON.stringify(await f.controller.paymentSummary(f.req(APPROVER), runId)),
    ).toBe(before);
  });

  it('FR-017: evidence for another instruction or another outcome cannot settle', async () => {
    await ingest('pev-cross-1', emp2, 'SETTLEMENT', amount1);
    await ingest('pev-kind-1', emp1, 'SETTLEMENT', amount1);
    await expect(
      f.reconciliation.record(f.req(RECONCILER), {
        reconciliationId: 'rec-cross-1',
        runId,
        instructionId: emp1,
        providerEvidenceId: 'pev-cross-1',
        outcome: 'SETTLED',
      }),
    ).rejects.toThrow(UnprocessableEntityException);
    await expect(
      f.reconciliation.record(f.req(RECONCILER), {
        reconciliationId: 'rec-kind-1',
        runId,
        instructionId: emp1,
        providerEvidenceId: 'pev-kind-1',
        outcome: 'RETURNED',
      }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('FR-017: an evidence row id cannot be reused for a second statement (append-only)', async () => {
    await ingest('pev-dup-1', emp1, 'SETTLEMENT', amount1);
    let caught: unknown = null;
    try {
      await ingest('pev-dup-1', emp1, 'SETTLEMENT', amount1);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ConflictException);
    expect((caught as ConflictException).getResponse()).toMatchObject({
      code: 'payroll.provider_evidence_id_reused',
    });
  });
});
