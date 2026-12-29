import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { sandboxEvidenceSignature } from './payroll-evidence';
import { SandboxInitiationAdapter } from './payroll-initiation.adapter';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  INITIATE_BODY,
  PAYROLL_ENV,
  PayrollFixture,
  PREPARER,
  ORG,
} from './payroll-test-fixture';

const RECONCILER = 'recon-17';
const SANDBOX_SIGNER = 'sandbox-test-key';

type Tables = PayrollFixture['db']['__tables'];

/** Row counts of every durable payment table, to prove a refusal or replay wrote nothing. */
function paymentCounts(tables: Tables) {
  return {
    facts: tables.payroll_instruction_facts.length,
    settlements: tables.payroll_settlements.length,
    returns: tables.payroll_returns.length,
    reconciliations: tables.payroll_reconciliations.length,
    instructions: tables.payroll_instructions.length,
  };
}

/**
 * FR-017: reconciliation is recorded only from cited, authenticated provider
 * evidence, through the reconciliation route, as durable append-only facts.
 * Without evidence the instruction stays where it is and nothing is resent.
 */
describe('FR-017: reconciliation from cited evidence through the route, durably', () => {
  let f: PayrollFixture;
  let runId: string;
  let emp1: string;
  let emp2: string;
  let amount1: string;
  let amount2: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    const base = createRunDto();
    f.authority.grant(ORG, RECONCILER, 'payroll.reconcile');
    const run = await f.controller.createRun(f.req(PREPARER), base);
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
    const one = summary.instructions.find(
      (i) => i.employeeId === 'e1111111-1111-4111-8111-111111111111',
    );
    const two = summary.instructions.find(
      (i) => i.employeeId === 'e2222222-2222-4222-8222-222222222222',
    );
    if (!one || !two) throw new Error('instructions missing');
    amount1 = one.amount;
    amount2 = two.amount;
  });

  afterEach(() => f.restoreEnv());

  async function ingest(
    evidenceId: string,
    instructionId: string,
    kind: 'SETTLEMENT' | 'RETURN',
    amount: string,
  ) {
    const evidenceRef = `bank-${evidenceId}`;
    return f.evidence.ingest(f.actor(APPROVER), runId, {
      evidenceId,
      instructionId,
      kind,
      amount,
      currency: 'ZAR',
      evidenceRef,
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(SANDBOX_SIGNER, {
        batchId: `${kind}|${evidenceId}|${instructionId}|${amount}|ZAR`,
        evidenceRef,
        environment: 'SANDBOX',
      }),
    });
  }

  const reconcile = (
    reconciliationId: string,
    instructionId: string,
    providerEvidenceId: string,
    outcome: 'SETTLED' | 'RETURNED',
  ) =>
    f.reconciliation.record(f.req(RECONCILER), {
      reconciliationId,
      runId,
      instructionId,
      providerEvidenceId,
      outcome,
    });

  it('D29-RETURN-BOUND: return evidence of another amount records nothing', async () => {
    await ingest('pev-17-x1', emp1, 'RETURN', '1.00');
    const before = paymentCounts(f.db.__tables);
    await expect(
      reconcile('rec-17-x1', emp1, 'pev-17-x1', 'RETURNED'),
    ).rejects.toMatchObject({
      response: { code: 'payroll.return_reference_mismatch' },
    });
    expect(paymentCounts(f.db.__tables)).toEqual(before);
  });

  it('D29-RETURN-BOUND: a second return of one instruction records nothing', async () => {
    await ingest('pev-17-y1', emp1, 'RETURN', amount1);
    await reconcile('rec-17-y1', emp1, 'pev-17-y1', 'RETURNED');
    const before = paymentCounts(f.db.__tables);
    await expect(
      reconcile('rec-17-y2', emp1, 'pev-17-y1', 'RETURNED'),
    ).rejects.toMatchObject({
      response: { code: 'payroll.return_already_applied' },
    });
    expect(paymentCounts(f.db.__tables)).toEqual(before);
  });

  it('FR-017: cited authenticated settlement evidence settles one instruction as durable SETTLEMENT and reconciliation rows', async () => {
    await ingest('pev-17-s1', emp1, 'SETTLEMENT', amount1);
    const out = await reconcile('rec-17-s1', emp1, 'pev-17-s1', 'SETTLED');
    expect(out).toEqual({
      instructionId: emp1,
      replay: false,
      state: 'SETTLED',
    });

    const tables = f.db.__tables;
    expect(tables.payroll_settlements).toHaveLength(1);
    expect(tables.payroll_settlements[0]).toMatchObject({
      instruction_id: emp1,
      fact_id: 'rec-17-s1',
      amount_text: amount1,
      currency: 'ZAR',
    });
    expect(tables.payroll_reconciliations).toEqual([
      expect.objectContaining({
        run_id: runId,
        reconciliation_id: 'rec-17-s1',
        instruction_id: emp1,
        outcome: 'SETTLED',
        provider_evidence_id: 'pev-17-s1',
        recorded_by: RECONCILER,
      }),
    ]);
    // Every payroll row carries both scope predicates.
    for (const row of [
      ...tables.payroll_settlements,
      ...tables.payroll_reconciliations,
      ...tables.payroll_instruction_facts,
    ]) {
      expect(row.tenant_id).toBe('tenant-a');
      expect(typeof row.organization_id).toBe('string');
    }
    // The other payee is untouched.
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(
      summary.instructions.find(
        (i) => i.employeeId === 'e2222222-2222-4222-8222-222222222222',
      )?.state,
    ).toBe('INSTRUCTED');
  });

  it('FR-017: the reconciled state survives a fresh module that reads the same durable rows', async () => {
    await ingest('pev-17-d1', emp1, 'SETTLEMENT', amount1);
    await reconcile('rec-17-d1', emp1, 'pev-17-d1', 'SETTLED');
    const before = await f.controller.paymentSummary(f.req(APPROVER), runId);

    const reopened = await createPayrollFixture(
      PAYROLL_ENV,
      new SandboxInitiationAdapter(),
      f.db,
    );
    reopened.authority.grant(ORG, RECONCILER, 'payroll.reconcile');
    try {
      const after = await reopened.controller.paymentSummary(
        reopened.req(APPROVER),
        runId,
      );
      expect(after).toEqual(before);
      // A replay through the reopened module writes nothing new.
      const counts = paymentCounts(f.db.__tables);
      const replay = await reopened.reconciliation.record(
        reopened.req(RECONCILER),
        {
          reconciliationId: 'rec-17-d1',
          runId,
          instructionId: emp1,
          providerEvidenceId: 'pev-17-d1',
          outcome: 'SETTLED',
        },
      );
      expect(replay).toEqual({
        instructionId: emp1,
        replay: true,
        state: 'SETTLED',
      });
      expect(paymentCounts(f.db.__tables)).toEqual(counts);
    } finally {
      reopened.restoreEnv();
    }
  });

  it('FR-017: cited return evidence records a RETURN row and never re-instructs the payee', async () => {
    // A return follows bank acceptance; from INSTRUCTED it would be UNRESOLVED.
    const evidenceRef = 'bank-ack-17';
    await f.controller.acceptBatch(f.req(APPROVER), runId, {
      batchId: 'batch-17',
      evidenceRef,
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(SANDBOX_SIGNER, {
        batchId: 'batch-17',
        evidenceRef,
        environment: 'SANDBOX',
      }),
    });
    await ingest('pev-17-r1', emp2, 'RETURN', amount2);
    const out = await reconcile('rec-17-r1', emp2, 'pev-17-r1', 'RETURNED');
    expect(out.state).toBe('RETURNED');
    expect(f.db.__tables.payroll_returns).toEqual([
      expect.objectContaining({ instruction_id: emp2, fact_id: 'rec-17-r1' }),
    ]);
    const instructions = f.db.__tables.payroll_instructions.length;
    // No blind repayment: the same batch intent replays and adds nothing.
    expect(
      await f.controller.createInstructions(
        f.req(APPROVER),
        runId,
        INITIATE_BODY,
      ),
    ).toEqual({ created: 0, instructions: 2 });
    expect(f.db.__tables.payroll_instructions).toHaveLength(instructions);
  });

  it('FR-017: with no cited evidence row the instruction stays where it is and nothing is written', async () => {
    const counts = paymentCounts(f.db.__tables);
    await expect(
      reconcile('rec-17-none', emp1, 'pev-17-absent', 'SETTLED'),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(paymentCounts(f.db.__tables)).toEqual(counts);
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(summary.instructions.map((i) => i.state)).toEqual([
      'INSTRUCTED',
      'INSTRUCTED',
    ]);
  });

  it('FR-017: evidence cited for the wrong outcome or the wrong instruction cannot reconcile', async () => {
    await ingest('pev-17-x1', emp1, 'SETTLEMENT', amount1);
    const counts = paymentCounts(f.db.__tables);
    await expect(
      reconcile('rec-17-x1', emp1, 'pev-17-x1', 'RETURNED'),
    ).rejects.toThrow(UnprocessableEntityException);
    await expect(
      reconcile('rec-17-x2', emp2, 'pev-17-x1', 'SETTLED'),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(paymentCounts(f.db.__tables)).toEqual(counts);
  });

  it('FR-017: the same reconciliation id with a different cited body is refused with 409 and changes nothing', async () => {
    await ingest('pev-17-b1', emp1, 'SETTLEMENT', amount1);
    await ingest('pev-17-b2', emp1, 'SETTLEMENT', amount1);
    await reconcile('rec-17-b1', emp1, 'pev-17-b1', 'SETTLED');
    const counts = paymentCounts(f.db.__tables);
    await expect(
      reconcile('rec-17-b1', emp1, 'pev-17-b2', 'SETTLED'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(paymentCounts(f.db.__tables)).toEqual(counts);
  });

  it('FR-017: durable payment facts are append-only; an edit of a recorded fact is refused by the store', async () => {
    await ingest('pev-17-a1', emp1, 'SETTLEMENT', amount1);
    await reconcile('rec-17-a1', emp1, 'pev-17-a1', 'SETTLED');
    await expect(
      f.db.payroll_settlements.updateMany({
        where: { fact_id: 'rec-17-a1' },
        data: { amount_text: '0.00' },
      }),
    ).rejects.toThrow(/append-only/);
    expect(f.db.__tables.payroll_settlements[0].amount_text).toBe(amount1);
  });
});
