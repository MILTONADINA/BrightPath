import {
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
const ACCEPT_BATCH = 'batch-2026-11-a';

function amountOf(
  instructions: { employeeId: string; amount: string }[],
  employeeId: string,
): string {
  const found = instructions.find((i) => i.employeeId === employeeId);
  if (!found) throw new Error(`no instruction for ${employeeId}`);
  return found.amount;
}

/** ZAR has two minor units: unresolved totals are rendered at that scale. */
const zar = (amount: string) => Number(amount).toFixed(2);

describe('payroll settlement results stay attributable and unresolved (FR-022)', () => {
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
    const evidenceRef = 'bank-ack-1';
    await f.controller.acceptBatch(f.req(APPROVER), runId, {
      batchId: ACCEPT_BATCH,
      evidenceRef,
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(SANDBOX_SIGNER, {
        batchId: ACCEPT_BATCH,
        evidenceRef,
        environment: 'SANDBOX',
      }),
    });
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    emp1 = `${runId}:e1111111-1111-4111-8111-111111111111`;
    emp2 = `${runId}:e2222222-2222-4222-8222-222222222222`;
    amount1 = amountOf(
      summary.instructions,
      'e1111111-1111-4111-8111-111111111111',
    );
    amount2 = amountOf(
      summary.instructions,
      'e2222222-2222-4222-8222-222222222222',
    );
  });

  afterEach(() => f.restoreEnv());

  const stateOf = async (employeeId: string) =>
    (
      await f.controller.paymentSummary(f.req(APPROVER), runId)
    ).instructions.find((i) => i.employeeId === employeeId)?.state;

  /**
   * Adapter-only ingestion: the sandbox adapter signs the statement and appends
   * an evidence row. A result never settles on its own; the restricted
   * reconciliation route must cite the row (FR-008, FR-017).
   */
  async function ingest(
    id: string,
    instructionId: string,
    amount: string,
    currency = 'ZAR',
    environment: 'SANDBOX' | 'LIVE' = 'SANDBOX',
    signedAmount = amount,
  ) {
    const evidenceId = `pev-${id}`;
    const evidenceRef = `bank-settle-${id}`;
    const ingested = await f.evidence.ingest(f.actor(APPROVER), runId, {
      evidenceId,
      instructionId,
      kind: 'SETTLEMENT',
      amount,
      currency,
      evidenceRef,
      environment,
      signature: sandboxEvidenceSignature(SANDBOX_SIGNER, {
        batchId: `SETTLEMENT|${evidenceId}|${instructionId}|${signedAmount}|${currency}`,
        evidenceRef,
        environment,
      }),
    });
    return { ingested, evidenceId };
  }

  async function reconcile(
    reconciliationId: string,
    instructionId: string,
    providerEvidenceId: string,
  ) {
    return await f.reconciliation.record(f.req(RECONCILER), {
      reconciliationId,
      runId,
      instructionId,
      providerEvidenceId,
      outcome: 'SETTLED',
    });
  }

  it('FR-022: a partial result leaves the instruction UNRESOLVED and its full amount visible as unresolved', async () => {
    const { evidenceId } = await ingest('partial', emp1, '0.01');
    const recorded = await reconcile('rec-partial', emp1, evidenceId);
    expect(recorded).toMatchObject({
      instructionId: emp1,
      replay: false,
      state: 'UNRESOLVED',
    });
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(summary.unresolved).toEqual([
      { currency: 'ZAR', amount: zar(amount1) },
    ]);
    expect(summary.currencies).toEqual([
      {
        currency: 'ZAR',
        instructed: zar(String(Number(amount1) + Number(amount2))),
        accepted: zar(String(Number(amount2))),
        settled: zar('0'),
      },
    ]);
  });

  it('FR-022: a wrong-currency result is attributed to its own employee and never settles or mixes currencies', async () => {
    const { evidenceId } = await ingest('usd', emp2, amount2, 'USD');
    await reconcile('rec-usd', emp2, evidenceId);
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'UNRESOLVED',
    );
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'ACCEPTED',
    );
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(summary.unresolved).toEqual([
      { currency: 'ZAR', amount: zar(amount2) },
    ]);
    expect(summary.currencies.map((c) => c.currency)).toEqual(['ZAR']);
  });

  it('FR-022: a replayed result is a no-op, and a second exact result for a settled instruction is contradictory, not a double settlement', async () => {
    const first = await ingest('1', emp1, amount1);
    await reconcile('rec-1', emp1, first.evidenceId);
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'SETTLED',
    );
    const replay = await reconcile('rec-1', emp1, first.evidenceId);
    expect(replay).toMatchObject({ replay: true });

    const second = await ingest('2', emp1, amount1);
    const contradictory = await reconcile('rec-2', emp1, second.evidenceId);
    expect(contradictory).toMatchObject({
      replay: false,
      state: 'UNRESOLVED',
    });
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(summary.unresolved).toEqual([
      { currency: 'ZAR', amount: zar(amount1) },
    ]);
    expect(summary.currencies[0].settled).toBe('0.00');
  });

  it('FR-022: an amount edited after signing is unauthenticated and leaves no fact behind', async () => {
    // Signed over the real amount, then the recorded amount is edited to 0.01.
    const { ingested, evidenceId } = await ingest(
      't',
      emp1,
      '0.01',
      'ZAR',
      'SANDBOX',
      amount1,
    );
    expect(ingested.authenticated).toBe(false);
    await expect(reconcile('rec-t', emp1, evidenceId)).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'ACCEPTED',
    );
    expect(
      (await f.controller.paymentSummary(f.req(APPROVER), runId)).unresolved,
    ).toEqual([]);
  });

  it('FR-014: an amount finer than its currency minor units is refused at ingest and never rounded into a settlement', async () => {
    await expect(ingest('fine', emp1, '0.005')).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'ACCEPTED',
    );
  });

  it('FR-022: an unknown instruction is refused and a LIVE result cannot settle in the sandbox', async () => {
    await expect(ingest('x', `${runId}:emp-404`, '1.00')).rejects.toThrow(
      UnprocessableEntityException,
    );
    await expect(ingest('live', emp1, amount1, 'ZAR', 'LIVE')).rejects.toThrow(
      ForbiddenException,
    );
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'ACCEPTED',
    );
  });

  it('FR-022: a preparer cannot record a settlement result even with authenticated evidence', async () => {
    const { evidenceId } = await ingest('prep', emp1, amount1);
    await expect(
      f.reconciliation.record(f.req(PREPARER), {
        reconciliationId: 'rec-prep',
        runId,
        instructionId: emp1,
        providerEvidenceId: evidenceId,
        outcome: 'SETTLED',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'ACCEPTED',
    );
  });
});
