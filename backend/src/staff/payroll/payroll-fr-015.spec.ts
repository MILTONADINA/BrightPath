import { HttpException } from '@nestjs/common';
import {
  createPayrollFixture,
  createRunDto,
  PAYROLL_ENV,
  PayrollFixture,
  APPROVER,
  PREPARER,
  INITIATE_BODY,
} from './payroll-test-fixture';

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
    // D29-PERIOD-ONCE-005: a period with a file takes no instruction.
    expect(
      await refusalOf(() =>
        f.controller.createInstructions(f.req(APPROVER), runId, INITIATE_BODY),
      ),
    ).toEqual({ status: 409, code: 'payroll.period_bank_file_exists' });
    f.restoreEnv();

    // Initiation is its own operation, on a period with no file.
    await approvedRun(PAYROLL_ENV);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
    expect(
      (await f.controller.paymentSummary(f.req(APPROVER), runId)).currencies,
    ).toHaveLength(1);
  });

  it('FR-015: initiation is refused when the profile does not admit a sandbox provider environment, and nothing is instructed', async () => {
    await approvedRun({ ...PAYROLL_ENV, PAYROLL_PROVIDER_ENVIRONMENT: 'LIVE' });
    await expect(
      f.controller.createInstructions(f.req(APPROVER), runId, INITIATE_BODY),
    ).rejects.toThrow();
    expect(
      (await f.controller.paymentSummary(f.req(APPROVER), runId)).currencies,
    ).toEqual([]);
  });

  it('BP-PAYROLL-PAYMENT-INITIATE-001 instructs one payment per employee for the frozen net and refuses without approval', async () => {
    f = await createPayrollFixture(PAYROLL_ENV);
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    runId = run.runId;
    const calc = await f.controller.calculate(f.req(PREPARER), runId);
    const nets = new Map(
      calc.result.lines
        .filter((l) => l.kind === 'NET')
        .map((l) => [l.employeeId, l.amount]),
    );
    await f.controller.approve(f.req(APPROVER), runId);

    // Initiation is its own admitted operation, one instruction per frozen employee.
    expect(
      await f.controller.createInstructions(
        f.req(APPROVER),
        runId,
        INITIATE_BODY,
      ),
    ).toEqual({ created: 2, instructions: 2 });
    const summary = await f.controller.paymentSummary(f.req(APPROVER), runId);
    expect(nets.get('e1111111-1111-4111-8111-111111111111')).toBe('895.00');
    expect(summary.instructions).toEqual([
      {
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        state: 'INSTRUCTED',
        amount: nets.get('e1111111-1111-4111-8111-111111111111'),
        currency: 'ZAR',
      },
      {
        employeeId: 'e2222222-2222-4222-8222-222222222222',
        state: 'INSTRUCTED',
        amount: nets.get('e2222222-2222-4222-8222-222222222222'),
        currency: 'ZAR',
      },
    ]);
    expect(summary.currencies).toEqual([
      {
        currency: 'ZAR',
        instructed: '2690.00',
        accepted: '0.00',
        settled: '0.00',
      },
    ]);
    expect(
      f.db.__tables.payroll_instructions
        .filter((i) => i.run_id === runId)
        .map((i) => i.employee_id)
        .sort(),
    ).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);

    // Without a current approval initiation is refused and no instruction is written.
    const unapproved = await f.controller.createRun(
      f.req(PREPARER),
      createRunDto({ start: '2026-12-01', end: '2026-12-31' }),
    );
    expect(
      await refusalOf(() =>
        f.controller.createInstructions(
          f.req(APPROVER),
          unapproved.runId,
          INITIATE_BODY,
        ),
      ),
    ).toEqual({ status: 409, code: 'payroll.approval_stale' });
    expect(
      f.db.__tables.payroll_instructions.filter(
        (i) => i.run_id === unapproved.runId,
      ),
    ).toEqual([]);
  });
});
