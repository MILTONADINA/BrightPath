import { ConflictException } from '@nestjs/common';
import { sandboxEvidenceSignature } from './payroll-evidence';
import {
  PayrollInitiationAdapter,
  PayrollInitiationOutcome,
  PayrollInitiationRequest,
} from './payroll-initiation.adapter';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PAYROLL_ENV,
  PayrollFixture,
  PREPARER,
  ORG,
  returnStatement,
} from './payroll-test-fixture';

const KEY = 'sandbox-test-key';
const RECONCILER = 'recon-journey';
const INTENT = { intentId: 'intent-journey-01' };
const BATCH = 'batch-journey-01';

/** Every provider call times out: each response is lost (FR-016). */
class LossyProvider extends PayrollInitiationAdapter {
  readonly calls: PayrollInitiationRequest[] = [];
  initiate(request: PayrollInitiationRequest): PayrollInitiationOutcome {
    this.calls.push(request);
    throw new Error('provider timeout');
  }
}

function acceptance() {
  const evidenceRef = 'bank-ack-journey';
  return {
    batchId: BATCH,
    evidenceRef,
    environment: 'SANDBOX' as const,
    signature: sandboxEvidenceSignature(KEY, {
      batchId: BATCH,
      evidenceRef,
      environment: 'SANDBOX',
    }),
  };
}

function signedReturn(
  f: PayrollFixture,
  returnId: string,
  instructionId: string,
) {
  const evidenceRef = `bank-return-${returnId}`;
  return {
    returnId,
    instructionId,
    evidenceRef,
    environment: 'SANDBOX' as const,
    signature: sandboxEvidenceSignature(KEY, {
      batchId: returnStatement(f.db, returnId, instructionId),
      evidenceRef,
      environment: 'SANDBOX',
    }),
  };
}

/**
 * Payment journey (FR-005, FR-007, FR-010, FR-016, FR-017): initiate with a
 * lost response, replay, accept, settle, return, reconcile and correct, with
 * every step persisted durably and re-read by a fresh module over the same rows.
 */
describe('payroll payment journey: initiate, accept, settle, return, reconcile, correct', () => {
  let f: PayrollFixture;
  let provider: LossyProvider;
  let runId: string;

  beforeEach(async () => {
    provider = new LossyProvider();
    f = await createPayrollFixture(PAYROLL_ENV, provider);
    const base = createRunDto();
    f.authority.grant(ORG, RECONCILER, 'payroll.reconcile');
    const run = await f.controller.createRun(f.req(PREPARER), base);
    runId = run.runId;
    await f.controller.calculate(f.req(PREPARER), runId);
    await f.controller.approve(f.req(APPROVER), runId);
  });

  afterEach(() => f.restoreEnv());

  const stateOf = async (employeeId: string) =>
    (
      await f.controller.paymentSummary(f.req(APPROVER), runId)
    ).instructions.find((i) => i.employeeId === employeeId)?.state;

  it('walks every step once, survives a lost response and a replay, and re-reads the same state from durable rows', async () => {
    // 1. Initiate: the provider response is lost for both payees.
    const first = await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INTENT,
    );
    expect(first).toEqual({ created: 2, instructions: 2 });
    expect(provider.calls).toHaveLength(2);
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'INDETERMINATE',
    );
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'INDETERMINATE',
    );
    const effectIds = provider.calls.map((c) => c.effectId);
    const persistedEffects = f.db.__tables.payroll_instructions.map(
      (r) => r.effect_id as string,
    );
    expect([...persistedEffects].sort()).toEqual([...effectIds].sort());

    // 2. Replay with the same intent: the provider is never called again.
    const replay = await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INTENT,
    );
    expect(replay).toEqual({ created: 0, instructions: 2 });
    expect(provider.calls).toHaveLength(2);
    expect(f.db.__tables.payroll_instructions).toHaveLength(2);

    // A different intent while effects are indeterminate is refused and reaches no provider.
    await expect(
      f.controller.createInstructions(f.req(APPROVER), runId, {
        intentId: 'intent-journey-02',
      }),
    ).rejects.toThrow(ConflictException);
    expect(provider.calls).toHaveLength(2);

    // 3. Accept: authenticated batch acceptance resolves the lost responses.
    await f.controller.acceptBatch(f.req(APPROVER), runId, acceptance());
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'ACCEPTED',
    );
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'ACCEPTED',
    );
    // Acceptance is not settlement: nothing is marked paid yet.
    const accepted = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(accepted.currencies[0].settled).toBe('0.00');

    // 4. Settle emp-2 through reconciliation citing authenticated evidence.
    const emp1 = `${runId}:e1111111-1111-4111-8111-111111111111`;
    const emp2 = `${runId}:e2222222-2222-4222-8222-222222222222`;
    const amount2 = accepted.instructions.find(
      (i) => i.employeeId === 'e2222222-2222-4222-8222-222222222222',
    )?.amount;
    if (!amount2)
      throw new Error(
        'no instruction for e2222222-2222-4222-8222-222222222222',
      );
    await f.evidence.ingest(f.actor(APPROVER), runId, {
      evidenceId: 'pev-journey-s2',
      instructionId: emp2,
      kind: 'SETTLEMENT',
      amount: amount2,
      currency: 'ZAR',
      evidenceRef: 'bank-pev-journey-s2',
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(KEY, {
        batchId: `SETTLEMENT|pev-journey-s2|${emp2}|${amount2}|ZAR`,
        evidenceRef: 'bank-pev-journey-s2',
        environment: 'SANDBOX',
      }),
    });
    const settled = await f.reconciliation.record(f.req(RECONCILER), {
      reconciliationId: 'rec-journey-s2',
      runId,
      instructionId: emp2,
      providerEvidenceId: 'pev-journey-s2',
      outcome: 'SETTLED',
    });
    expect(settled.state).toBe('SETTLED');

    // 5. Return emp-1 with an authenticated return; a replay creates nothing new.
    const returned = await f.returns.recordReturn(
      f.req(APPROVER),
      runId,
      signedReturn(f, 'ret-journey-1', emp1),
    );
    expect(returned.state).toBe('RETURNED');
    const factsAfterReturn = f.db.__tables.payroll_instruction_facts.length;
    await expect(
      f.returns.recordReturn(
        f.req(APPROVER),
        runId,
        signedReturn(f, 'ret-journey-1', emp1),
      ),
    ).rejects.toMatchObject({
      response: { code: 'payroll.return_already_applied' },
    });
    expect(f.db.__tables.payroll_instruction_facts).toHaveLength(
      factsAfterReturn,
    );

    // 6. Reconcile replay: the same reconciliation is a replay, not a second settlement.
    const reconcileReplay = await f.reconciliation.record(f.req(RECONCILER), {
      reconciliationId: 'rec-journey-s2',
      runId,
      instructionId: emp2,
      providerEvidenceId: 'pev-journey-s2',
      outcome: 'SETTLED',
    });
    expect(reconcileReplay).toEqual({
      instructionId: emp2,
      replay: true,
      state: 'SETTLED',
    });
    expect(f.db.__tables.payroll_settlements).toHaveLength(1);

    // 7. Correct: a linked correction version, approved by a different approver.
    const correction = await f.corrections.correct(f.req(PREPARER), runId, {
      intentId: 'intent-journey-correction',
      kind: 'OFF_CYCLE',
      deltaNet: '5.00',
    });
    expect(correction.replay).toBe(false);
    await f.corrections.approveCorrection(
      f.req(APPROVER),
      runId,
      'intent-journey-correction',
    );
    expect(f.db.__tables.payroll_corrections).toEqual([
      expect.objectContaining({
        correction_id: 'intent-journey-correction',
        kind: 'OFF_CYCLE',
      }),
    ]);
    expect(f.db.__tables.payroll_correction_approvals).toHaveLength(1);

    // No blind repayment: the returned instruction is not re-sent by a replay.
    expect(
      await f.controller.createInstructions(f.req(APPROVER), runId, INTENT),
    ).toEqual({ created: 0, instructions: 2 });
    expect(provider.calls).toHaveLength(2);

    // Durability: a fresh module over the same rows reads the identical state.
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    const reopened = await createPayrollFixture(
      PAYROLL_ENV,
      new LossyProvider(),
      f.db,
    );
    try {
      expect(
        await reopened.controller.paymentSummary(reopened.req(APPROVER), runId),
      ).toEqual(summary);
      const detail = await reopened.runsRead.get(reopened.req(APPROVER), runId);
      expect(detail).toMatchObject({
        runId,
        instructionCount: 2,
        approvalCurrent: true,
      });
      expect(detail.correctionVersionCount).toBeGreaterThan(0);
    } finally {
      reopened.restoreEnv();
    }
  });

  it('a lost response after the durable pre-attempt record never re-sends on the next request', async () => {
    await f.controller.createInstructions(f.req(APPROVER), runId, INTENT);
    // The pre-attempt record is durable before the provider was called.
    const kinds = f.db.__tables.payroll_instruction_facts.map((r) => r.kind);
    expect(kinds).toEqual(expect.arrayContaining(['INITIATION_ATTEMPT']));
    // A new module (fresh process) over the same rows: no instruction is re-sent.
    const reopened = await createPayrollFixture(PAYROLL_ENV, provider, f.db);
    try {
      const again = await reopened.controller.createInstructions(
        reopened.req(APPROVER),
        runId,
        INTENT,
      );
      expect(again).toEqual({ created: 0, instructions: 2 });
      expect(provider.calls).toHaveLength(2);
    } finally {
      reopened.restoreEnv();
    }
  });
});
