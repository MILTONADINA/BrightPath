import {
  createPayrollFixture,
  createRunDto,
  PAYROLL_ENV,
  PayrollFixture,
  APPROVER,
  PREPARER,
  INITIATE_BODY,
} from './payroll-test-fixture';

describe('payroll payment initiation is a separately admitted operation (FR-015)', () => {
  let f: PayrollFixture;
  let runId: string;

  afterEach(() => f?.restoreEnv());

  async function approvedRun(env: Record<string, string | undefined>) {
    f = await createPayrollFixture(env);
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    runId = run.runId;
    await f.controller.calculate(f.req(PREPARER), runId);
    await f.controller.approve(f.req(APPROVER), runId);
  }

  it('FR-015: BP-PAYROLL-PAYMENT-INITIATE-AC-001 producing a bank file creates no payment instruction and activates no provider', async () => {
    await approvedRun(PAYROLL_ENV);
    await f.exports.generateBankFile(f.actor(APPROVER), runId);
    expect(
      (await f.controller.paymentSummary(f.req(APPROVER), runId)).currencies,
    ).toEqual([]);
    await f.controller.createInstructions(f.req(APPROVER), runId, INITIATE_BODY);
    expect(
      (await f.controller.paymentSummary(f.req(APPROVER), runId)).currencies,
    ).toHaveLength(1);
  });

  it('FR-015: initiation is refused when the profile does not admit a sandbox provider environment, and nothing is instructed', async () => {
    await approvedRun({ ...PAYROLL_ENV, PAYROLL_PROVIDER_ENVIRONMENT: 'LIVE' });
    await expect(f.controller.createInstructions(f.req(APPROVER), runId, INITIATE_BODY),
    ).rejects.toThrow();
    expect(
      (await f.controller.paymentSummary(f.req(APPROVER), runId)).currencies,
    ).toEqual([]);
  });
});
