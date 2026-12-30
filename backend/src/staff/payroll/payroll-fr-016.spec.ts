import { ConflictException } from '@nestjs/common';
import {
  PayrollInitiationAdapter,
  PayrollInitiationOutcome,
  PayrollInitiationRequest,
} from './payroll-initiation.adapter';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
  PAYROLL_ENV,
} from './payroll-test-fixture';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Records every provider call; a lost response is a timeout (thrown). */
class ProviderDouble extends PayrollInitiationAdapter {
  readonly calls: PayrollInitiationRequest[] = [];

  constructor(private readonly lose: boolean) {
    super();
  }

  initiate(request: PayrollInitiationRequest): PayrollInitiationOutcome {
    this.calls.push(request);
    if (this.lose) throw new Error('provider timeout');
    return { status: 'ACCEPTED_FOR_PROCESSING' };
  }
}

describe('payroll initiation is ZERO_OR_ONE under one intent (FR-016)', () => {
  let f: PayrollFixture;
  let provider: ProviderDouble;
  let runId: string;

  async function approvedRun(lose: boolean) {
    provider = new ProviderDouble(lose);
    f = await createPayrollFixture(PAYROLL_ENV, provider);
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    runId = run.runId;
    await f.controller.calculate(f.req(PREPARER), runId);
    await f.controller.approve(f.req(APPROVER), runId);
  }

  afterEach(() => f?.restoreEnv());

  const states = async () =>
    (
      await f.controller.paymentSummary(f.req(APPROVER), runId)
    ).instructions.map((i) => i.state);

  it('FR-016: BP-PAYROLL-PAYMENT-INITIATE-AC-001 each instruction reaches the provider once with a server-issued effect id', async () => {
    await approvedRun(false);
    const result = await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      {
        intentId: 'intent-accept-01',
      },
    );
    expect(result).toEqual({ created: 2, instructions: 2 });
    expect(provider.calls).toHaveLength(2);
    for (const call of provider.calls) {
      expect(call.effectId).toMatch(UUID);
      expect(call.effectId).not.toBe('intent-accept-01');
    }
    expect(new Set(provider.calls.map((c) => c.effectId)).size).toBe(2);
    // Acknowledged for processing is not settlement: no wage is marked paid.
    expect(await states()).toEqual(['INSTRUCTED', 'INSTRUCTED']);
    expect(
      (await f.controller.paymentSummary(f.req(APPROVER), runId)).currencies[0]
        .settled,
    ).toBe('0.00');
  });

  it('FR-016: a lost response preserves one intent and an INDETERMINATE state, and creates no duplicate instruction', async () => {
    await approvedRun(true);
    await f.controller.createInstructions(f.req(APPROVER), runId, {
      intentId: 'intent-lost-01',
    });
    expect(provider.calls).toHaveLength(2);
    expect(await states()).toEqual(['INDETERMINATE', 'INDETERMINATE']);
  });

  it('FR-016: a retry with the same intent after a lost response never calls the provider again and keeps the effect identity', async () => {
    await approvedRun(true);
    const body = { intentId: 'intent-lost-02' };
    const first = await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      body,
    );
    const effectIds = provider.calls.map((c) => c.effectId);
    const replay = await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      body,
    );
    expect(replay).toEqual({ created: 0, instructions: first.instructions });
    expect(provider.calls).toHaveLength(2);
    expect(provider.calls.map((c) => c.effectId)).toEqual(effectIds);
    expect(await states()).toEqual(['INDETERMINATE', 'INDETERMINATE']);
  });

  it('FR-016: a different intent after a lost response is refused and reaches no provider', async () => {
    await approvedRun(true);
    await f.controller.createInstructions(f.req(APPROVER), runId, {
      intentId: 'intent-lost-03',
    });
    await expect(
      f.controller.createInstructions(f.req(APPROVER), runId, {
        intentId: 'intent-lost-04',
      }),
    ).rejects.toThrow(ConflictException);
    expect(provider.calls).toHaveLength(2);
    expect(await states()).toEqual(['INDETERMINATE', 'INDETERMINATE']);
  });
});
