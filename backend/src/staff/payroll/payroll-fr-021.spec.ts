import { sandboxEvidenceSignature } from './payroll-evidence';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
  INITIATE_BODY,
} from './payroll-test-fixture';

const RECONCILER = 'recon-21';
const SANDBOX_SIGNER = 'sandbox-test-key';
const ACCEPT_BATCH = 'batch-2026-11-fr21';

describe('payroll settlement is per employee and per instruction (FR-021)', () => {
  let f: PayrollFixture;
  let runId: string;
  let emp1: string;
  let emp2: string;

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
    const evidenceRef = 'bank-ack-fr21';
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
    emp1 = `${runId}:e1111111-1111-4111-8111-111111111111`;
    emp2 = `${runId}:e2222222-2222-4222-8222-222222222222`;
  });

  afterEach(() => f.restoreEnv());

  const stateOf = async (employeeId: string) =>
    (
      await f.controller.paymentSummary(f.req(APPROVER), runId)
    ).instructions.find((i) => i.employeeId === employeeId)?.state;

  const amountOf = async (employeeId: string) => {
    const found = (
      await f.controller.paymentSummary(f.req(APPROVER), runId)
    ).instructions.find((i) => i.employeeId === employeeId);
    if (!found) throw new Error(`no instruction for ${employeeId}`);
    return found.amount;
  };

  async function ingest(id: string, instructionId: string, amount: string) {
    const evidenceId = `pev-fr21-${id}`;
    const evidenceRef = `bank-settle-fr21-${id}`;
    await f.evidence.ingest(f.actor(APPROVER), runId, {
      evidenceId,
      instructionId,
      kind: 'SETTLEMENT',
      amount,
      currency: 'ZAR',
      evidenceRef,
      environment: 'SANDBOX',
      signature: sandboxEvidenceSignature(SANDBOX_SIGNER, {
        batchId: `SETTLEMENT|${evidenceId}|${instructionId}|${amount}|ZAR`,
        evidenceRef,
        environment: 'SANDBOX',
      }),
    });
    return evidenceId;
  }

  async function settle(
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

  it('FR-021: BP-PAYROLL-PAYMENT-SETTLE-AC-001 batch acceptance alone marks no employee settled', async () => {
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'ACCEPTED',
    );
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'ACCEPTED',
    );
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(summary.currencies[0].settled).toBe('0.00');
  });

  it('FR-021: settlement is recorded for the one employee whose authenticated evidence is cited; the other stays accepted', async () => {
    const net1 = await amountOf('e1111111-1111-4111-8111-111111111111');
    const net2 = await amountOf('e2222222-2222-4222-8222-222222222222');
    const evidenceId = await ingest('emp1', emp1, net1);
    await settle('rec-fr21-emp1', emp1, evidenceId);
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'SETTLED',
    );
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'ACCEPTED',
    );
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(summary.currencies[0]).toMatchObject({
      accepted: net2,
      settled: net1,
    });
  });

  it('FR-021: a settlement without conclusive evidence for that instruction is refused and marks no one', async () => {
    await expect(
      Promise.resolve().then(() =>
        settle('rec-fr21-none', emp2, 'pev-does-not-exist'),
      ),
    ).rejects.toThrow();
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'ACCEPTED',
    );
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'ACCEPTED',
    );
  });

  it('FR-021: evidence recorded for one employee cannot settle a different employee', async () => {
    const evidenceId = await ingest('emp2-only', emp2, '2000.00');
    await expect(
      Promise.resolve().then(() => settle('rec-fr21-cross', emp1, evidenceId)),
    ).rejects.toThrow();
    expect(await stateOf('e1111111-1111-4111-8111-111111111111')).toBe(
      'ACCEPTED',
    );
    expect(await stateOf('e2222222-2222-4222-8222-222222222222')).toBe(
      'ACCEPTED',
    );
  });
});
