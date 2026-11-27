import { HttpException } from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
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

describe('US-29.4: bank export bytes are scoped to the approved run (FR-003)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  it('FR-003: export bytes bind the approved cohort, calculation, currency and masked payee projection', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    const calc = await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);

    const meta = await f.exports.generateBankFile(f.actor(APPROVER), run.runId);
    const retrieved = await f.exports.retrieveBankFile(
      f.actor(APPROVER),
      run.runId,
      meta.exportId,
      'payroll.bank_file',
    );

    expect(retrieved.bytes).toContain(`cohort=${calc.run.cohortDigest}`);
    expect(retrieved.bytes).toContain(
      `calculation=${calc.run.calculationDigest}`,
    );
    expect(retrieved.bytes).toContain('ZAR');
    expect(retrieved.bytes).toContain('****7777');
    expect(meta.employeeCount).toBe(2);
    expect(meta.currency).toBe('ZAR');
  });

  it('FR-003: producing and downloading the export does not mark any wage paid or prove bank acceptance', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      run.runId,
      INITIATE_BODY,
    );

    const meta = await f.exports.generateBankFile(f.actor(APPROVER), run.runId);
    await f.exports.retrieveBankFile(
      f.actor(APPROVER),
      run.runId,
      meta.exportId,
      'payroll.bank_file',
    );

    const summary = await f.controller.paymentSummary(
      f.req(APPROVER),
      run.runId,
    );
    expect(summary.instructions.length).toBe(2);
    expect(summary.instructions.every((i) => i.state === 'INSTRUCTED')).toBe(
      true,
    );
    for (const total of summary.currencies) {
      expect(total.settled).toMatch(/^0(\.0+)?$/);
      expect(total.accepted).toMatch(/^0(\.0+)?$/);
    }
  });

  it('FR-003: no bank export is produced for a run that has no current approval', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);

    const refusal = await refusalOf(() =>
      f.exports.generateBankFile(f.actor(APPROVER), run.runId),
    );
    expect(refusal.status).toBe(409);
    expect(refusal.code).toBe('payroll.approval_stale');
  });

  it('BP-PAYROLL-BANK-EXPORT-001 binds the approved run, currency and a masked payee projection and claims no payment', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    const calc = await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);

    const meta = await f.exports.generateBankFile(f.actor(APPROVER), run.runId);
    const file = await f.exports.retrieveBankFile(
      f.actor(APPROVER),
      run.runId,
      meta.exportId,
      'payroll.bank_file',
    );

    // The generation answer is an export reference and its binding, never a payment claim.
    expect(Object.keys(meta).sort()).toEqual([
      'contentDigest',
      'currency',
      'employeeCount',
      'exportId',
      'purpose',
      'runId',
      'runVersion',
    ]);
    expect(file.bytes).toContain(`run=${run.runId}`);
    expect(file.bytes).toContain(`cohort=${calc.result.cohortDigest}`);
    expect(file.bytes).toContain(`calculation=${calc.result.contentDigest}`);
    expect(meta).toMatchObject({
      runVersion: 1,
      currency: 'ZAR',
      employeeCount: 2,
    });

    // The payee projection binds each frozen payee account, its masked display value and the
    // approved net in the run's currency; nothing in the bytes claims payment.
    const payeeRows = file.bytes
      .split('\n')
      .filter((line) => line.startsWith('emp-'));
    expect(payeeRows).toHaveLength(2);
    for (const row of payeeRows) {
      const [employeeId, payeeAccountId, accountMask, currency, net] =
        row.split(',');
      const approvedNet = calc.result.lines.find(
        (l) => l.employeeId === employeeId && l.kind === 'NET',
      );
      expect(currency).toBe('ZAR');
      expect(net).toBe(approvedNet?.amount);
      expect(accountMask).toBe(`****${payeeAccountId.slice(-4)}`);
      expect(accountMask).not.toBe(payeeAccountId);
    }
    expect(file.bytes).not.toMatch(/\b(paid|settled|accepted)\b/i);

    // Producing and downloading the file instructs and settles nothing.
    expect(
      await f.controller.paymentSummary(f.req(APPROVER), run.runId),
    ).toEqual({
      currencies: [],
      unresolved: [],
      instructions: [],
    });
  });
});
