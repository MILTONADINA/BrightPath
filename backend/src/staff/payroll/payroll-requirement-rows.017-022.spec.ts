import { sandboxEvidenceSignature } from './payroll-evidence';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  INITIATE_BODY,
  PayrollFixture,
  PREPARER,
  RECOVERY,
} from './payroll-test-fixture';
import { refusalOf } from './payroll-rows.spec-helper';

const RECONCILER = 'recon-rows';
const SIGNER = 'sandbox-test-key';

describe('feature 29 requirement rows FR-017..FR-022', () => {
  let f: PayrollFixture;
  let runId: string;
  let emp1: string;
  let emp2: string;
  let amount1: string;
  let amount2: string;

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
    emp1 = `${runId}:e1111111-1111-4111-8111-111111111111`;
    emp2 = `${runId}:e2222222-2222-4222-8222-222222222222`;
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    amount1 =
      summary.instructions.find(
        (i) => i.employeeId === 'e1111111-1111-4111-8111-111111111111',
      )?.amount ?? '';
    amount2 =
      summary.instructions.find(
        (i) => i.employeeId === 'e2222222-2222-4222-8222-222222222222',
      )?.amount ?? '';
  });
  afterEach(() => f.restoreEnv());

  const accept = (evidenceRef = 'bank-ack-rows') =>
    f.controller.acceptBatch(f.req(APPROVER), runId, {
      batchId: 'batch-rows',
      evidenceRef,
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(SIGNER, {
        batchId: 'batch-rows',
        evidenceRef,
        environment: 'SANDBOX',
      }),
    });

  const ret = (returnId: string, instructionId: string) => ({
    returnId,
    instructionId,
    evidenceRef: `bank-return-${returnId}`,
    environment: 'SANDBOX' as const,
    signature: sandboxEvidenceSignature(SIGNER, {
      batchId: `return:${returnId}`,
      evidenceRef: `bank-return-${returnId}`,
      environment: 'SANDBOX',
    }),
  });

  async function ingest(
    id: string,
    instructionId: string,
    amount: string,
    currency = 'ZAR',
  ) {
    const evidenceId = `pev-rows-${id}`;
    const evidenceRef = `bank-settle-${id}`;
    await f.evidence.ingest(f.actor(APPROVER), runId, {
      evidenceId,
      instructionId,
      kind: 'SETTLEMENT',
      amount,
      currency,
      evidenceRef,
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(SIGNER, {
        batchId: `SETTLEMENT|${evidenceId}|${instructionId}|${amount}|${currency}`,
        evidenceRef,
        environment: 'SANDBOX',
      }),
    });
    return evidenceId;
  }

  const reconcile = (id: string, instructionId: string, evidenceId: string) =>
    f.reconciliation.record(f.req(RECONCILER), {
      reconciliationId: id,
      runId,
      instructionId,
      providerEvidenceId: evidenceId,
      outcome: 'SETTLED',
    });

  const stateOf = async (employeeId: string) =>
    (
      await f.controller.paymentSummary(f.req(APPROVER), runId)
    ).instructions.find((i) => i.employeeId === employeeId)?.state;

  it('BP-PAYROLL-PAYMENT-RECONCILE-001 FR-017: an ambiguous payment reconciles only from cited authenticated evidence and a timeout authorizes no repayment', async () => {
    const instructionsBefore = f.db.__tables.payroll_instructions.length;
    expect(
      await refusalOf(() => reconcile('rec-r17-none', emp1, 'pev-absent')),
    ).toEqual({ status: 422, code: 'payroll.provider_evidence_required' });
    expect(f.db.__tables.payroll_settlements).toHaveLength(0);

    const evidenceId = await ingest('r17', emp1, amount1);
    const out = await reconcile('rec-r17', emp1, evidenceId);
    expect(out).toEqual({
      instructionId: emp1,
      replay: false,
      state: 'SETTLED',
    });
    expect(f.db.__tables.payroll_reconciliations).toHaveLength(1);
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'INSTRUCTED',
    );
    // No blind repayment: the same intent re-instructs nobody.
    expect(
      await f.controller.createInstructions(
        f.req(APPROVER),
        runId,
        INITIATE_BODY,
      ),
    ).toEqual({ created: 0, instructions: 2 });
    expect(f.db.__tables.payroll_instructions).toHaveLength(instructionsBefore);
  });

  it('BP-PAYROLL-PAYMENT-RECONCILE-001 FR-018: the recovery authority survives a profile disable so an initiated payment can still be reconciled', async () => {
    const evidenceId = await ingest('r18', emp1, amount1);
    process.env.PAYROLL_ENABLED = 'false';
    // Ordinary payroll routes are shut by the disable.
    expect(
      (
        await refusalOf(() =>
          f.controller.paymentSummary(f.req(APPROVER), runId),
        )
      ).status,
    ).toBe(403);
    // The recovery grant still reads the initiated instructions.
    const view = await f.recovery.instructionStates(f.req(RECOVERY), runId);
    expect(view.instructions.map((i) => i.employeeId).sort()).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);
    // And the reconcile holder can still settle the initiated payment from cited evidence.
    expect(await reconcile('rec-r18', emp1, evidenceId)).toMatchObject({
      state: 'SETTLED',
    });
    // The recovery grant itself confers no approval power.
    expect(
      (await refusalOf(() => f.controller.approve(f.req(RECOVERY), runId)))
        .status,
    ).toBe(403);
    // A principal without the reconcile capability is still refused.
    expect(
      await refusalOf(() =>
        f.reconciliation.record(f.req('stranger-18'), {
          reconciliationId: 'rec-r18-x',
          runId,
          instructionId: emp2,
          providerEvidenceId: evidenceId,
          outcome: 'SETTLED',
        }),
      ),
    ).toMatchObject({ status: 403 });
  });

  it('BP-PAYROLL-PAYMENT-RETURN-001 FR-019: an authenticated return is a new fact that keeps initiation history, charges no other payee and replays without double-counting', async () => {
    await accept();
    const factsBefore = f.db.__tables.payroll_instruction_facts.length;
    const first = await f.returns.recordReturn(
      f.req(APPROVER),
      runId,
      ret('r19', emp1),
    );
    expect(first).toMatchObject({ state: 'RETURNED', replay: false });
    expect(f.db.__tables.payroll_instruction_facts.length).toBe(
      factsBefore + 1,
    );
    expect(f.db.__tables.payroll_returns).toHaveLength(1);
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'ACCEPTED',
    );

    const replay = await f.returns.recordReturn(
      f.req(APPROVER),
      runId,
      ret('r19', emp1),
    );
    expect(replay).toEqual({ ...first, replay: true });
    expect(f.db.__tables.payroll_returns).toHaveLength(1);
    expect(f.db.__tables.payroll_instruction_facts).toHaveLength(
      factsBefore + 1,
    );
    expect(
      await refusalOf(() =>
        f.returns.recordReturn(f.req(APPROVER), runId, {
          ...ret('r19-bad', emp2),
          signature: 'deadbeef',
        }),
      ),
    ).toMatchObject({ status: 422 });
    expect(f.db.__tables.payroll_returns).toHaveLength(1);
  });

  it('BP-PAYROLL-PAYMENT-RETURN-001 FR-020: a return triggers the declared employee-safe recovery and re-instructs nobody', async () => {
    await accept();
    const out = await f.returns.recordReturn(
      f.req(APPROVER),
      runId,
      ret('r20', emp2),
    );
    expect(out.recovery).toEqual({
      action: 'EMPLOYEE_SAFE_RECOVERY',
      employeeId: 'e2222222-2222-4222-8222-222222222222',
      instructionId: emp2,
    });
    expect(
      await f.controller.createInstructions(
        f.req(APPROVER),
        runId,
        INITIATE_BODY,
      ),
    ).toEqual({ created: 0, instructions: 2 });
    expect(amount2.length).toBeGreaterThan(0);
  });

  it('BP-PAYROLL-PAYMENT-SETTLE-001 FR-021: settlement is per employee from conclusive evidence and batch acceptance settles nobody', async () => {
    await accept();
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'ACCEPTED',
    );
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'ACCEPTED',
    );
    expect(f.db.__tables.payroll_settlements).toHaveLength(0);

    const evidenceId = await ingest('r21', emp1, amount1);
    await reconcile('rec-r21', emp1, evidenceId);
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'SETTLED',
    );
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'ACCEPTED',
    );
    // Evidence for one employee cannot settle another.
    const only2 = await ingest('r21b', emp2, amount2);
    expect(
      await refusalOf(() => reconcile('rec-r21-x', emp1, only2)),
    ).toMatchObject({ status: 422 });
    expect(f.db.__tables.payroll_settlements).toHaveLength(1);
  });

  it('BP-PAYROLL-PAYMENT-SETTLE-001 FR-022: partial and wrong-currency results stay attributable to their employee and unresolved amounts stay visible', async () => {
    await accept();
    const partial = await ingest('r22p', emp1, '0.01');
    expect(await reconcile('rec-r22p', emp1, partial)).toMatchObject({
      state: 'UNRESOLVED',
    });
    const usd = await ingest('r22u', emp2, amount2, 'USD');
    await reconcile('rec-r22u', emp2, usd);
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'UNRESOLVED',
    );
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'UNRESOLVED',
    );
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(summary.unresolved).toHaveLength(1);
    expect(summary.unresolved[0].currency).toBe('ZAR');
    expect(Number(summary.unresolved[0].amount)).toBeCloseTo(
      Number(amount1) + Number(amount2),
      2,
    );
    expect(summary.currencies.map((c) => c.currency)).toEqual(['ZAR']);
    expect(summary.currencies[0].settled).toBe('0.00');
  });
});
