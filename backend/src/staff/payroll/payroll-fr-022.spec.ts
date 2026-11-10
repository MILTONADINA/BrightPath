import { UnprocessableEntityException } from '@nestjs/common';
import { sandboxEvidenceSignature } from './payroll-evidence';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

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

function settlement(
  settlementId: string,
  instructionId: string,
  amount: string,
  currency = 'ZAR',
  evidenceRef = `bank-settle-${settlementId}`,
  environment: 'SANDBOX' | 'LIVE' = 'SANDBOX',
) {
  return {
    settlementId,
    instructionId,
    amount,
    currency,
    evidenceRef,
    environment,
    signature: sandboxEvidenceSignature(SANDBOX_SIGNER, {
      batchId: `settlement|${settlementId}|${instructionId}|${amount}|${currency}`,
      evidenceRef,
      environment,
    }),
  };
}

describe('payroll settlement results stay attributable and unresolved (FR-022)', () => {
  let f: PayrollFixture;
  let runId: string;
  let emp1: string;
  let emp2: string;
  let amount1: string;
  let amount2: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    const run = f.controller.createRun(f.req(PREPARER), createRunDto());
    runId = run.runId;
    f.controller.calculate(f.req(PREPARER), runId);
    f.controller.approve(f.req(APPROVER), runId);
    f.controller.createInstructions(f.req(APPROVER), runId);
    const evidenceRef = 'bank-ack-1';
    f.controller.acceptBatch(f.req(APPROVER), runId, {
      batchId: ACCEPT_BATCH,
      evidenceRef,
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(SANDBOX_SIGNER, {
        batchId: ACCEPT_BATCH,
        evidenceRef,
        environment: 'SANDBOX',
      }),
    });
    const summary = f.controller.paymentSummary(f.req(APPROVER), runId);
    emp1 = `${runId}:emp-1`;
    emp2 = `${runId}:emp-2`;
    amount1 = amountOf(summary.instructions, 'emp-1');
    amount2 = amountOf(summary.instructions, 'emp-2');
  });

  afterEach(() => f.restoreEnv());

  const stateOf = (employeeId: string) =>
    f.controller
      .paymentSummary(f.req(APPROVER), runId)
      .instructions.find((i) => i.employeeId === employeeId)?.state;

  it('FR-022: a partial result leaves the instruction UNRESOLVED and its full amount visible as unresolved', () => {
    const recorded = f.settlements.recordSettlement(
      f.req(APPROVER),
      runId,
      settlement('set-partial', emp1, '0.01'),
    );
    expect(recorded).toMatchObject({
      instructionId: emp1,
      replay: false,
      state: 'UNRESOLVED',
      facts: 2,
    });
    const summary = f.controller.paymentSummary(f.req(APPROVER), runId);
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

  it('FR-022: a wrong-currency result is attributed to its own employee and never settles or mixes currencies', () => {
    f.settlements.recordSettlement(
      f.req(APPROVER),
      runId,
      settlement('set-usd', emp2, amount2, 'USD'),
    );
    expect(stateOf('emp-2')).toBe('UNRESOLVED');
    expect(stateOf('emp-1')).toBe('ACCEPTED');
    const summary = f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(summary.unresolved).toEqual([
      { currency: 'ZAR', amount: zar(amount2) },
    ]);
    expect(summary.currencies.map((c) => c.currency)).toEqual(['ZAR']);
  });

  it('FR-022: a replayed result is a no-op, and a second exact result for a settled instruction is contradictory, not a double settlement', () => {
    const first = settlement('set-1', emp1, amount1);
    f.settlements.recordSettlement(f.req(APPROVER), runId, first);
    expect(stateOf('emp-1')).toBe('SETTLED');
    const replay = f.settlements.recordSettlement(
      f.req(APPROVER),
      runId,
      first,
    );
    expect(replay).toMatchObject({ replay: true, facts: 2 });

    const second = f.settlements.recordSettlement(
      f.req(APPROVER),
      runId,
      settlement('set-2', emp1, amount1),
    );
    expect(second).toMatchObject({
      replay: false,
      state: 'UNRESOLVED',
      facts: 3,
    });
    const summary = f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(summary.unresolved).toEqual([
      { currency: 'ZAR', amount: zar(amount1) },
    ]);
    expect(summary.currencies[0].settled).toBe('0.00');
  });

  it('FR-022: an amount edited after signing is unauthenticated and leaves no fact behind', () => {
    const tampered = {
      ...settlement('set-t', emp1, amount1),
      amount: '0.01',
    };
    expect(() =>
      f.settlements.recordSettlement(f.req(APPROVER), runId, tampered),
    ).toThrow(UnprocessableEntityException);
    expect(stateOf('emp-1')).toBe('ACCEPTED');
    expect(
      f.controller.paymentSummary(f.req(APPROVER), runId).unresolved,
    ).toEqual([]);
  });

  it('FR-022: an unknown instruction is refused and a LIVE result is refused by the sandbox environment', () => {
    expect(() =>
      f.settlements.recordSettlement(
        f.req(APPROVER),
        runId,
        settlement('set-x', `${runId}:emp-404`, '1.00'),
      ),
    ).toThrow(UnprocessableEntityException);
    expect(() =>
      f.settlements.recordSettlement(
        f.req(APPROVER),
        runId,
        settlement('set-live', emp1, amount1, 'ZAR', 'bank-live', 'LIVE'),
      ),
    ).toThrow(UnprocessableEntityException);
    expect(stateOf('emp-1')).toBe('ACCEPTED');
  });
});
