import { NotFoundException } from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  EMP1_USER,
  EMP2_USER,
  PayrollFixture,
  PREPARER,
  RECOVERY,
} from './payroll-test-fixture';

describe('FR-023: a payslip is a content-addressed minimum-data projection of the approved version', () => {
  let f: PayrollFixture;
  let runId: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    runId = (await f.controller.createRun(f.req(PREPARER), createRunDto()))
      .runId;
    await f.controller.calculate(f.req(PREPARER), runId);
  });

  afterEach(() => f.restoreEnv());

  it('FR-023: nothing is issued before approval', async () => {
    await expect(
      f.payslips.payslip(
        f.req(EMP1_USER),
        runId,
        'e1111111-1111-4111-8111-111111111111',
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('FR-023: the payslip names the exact currency and source version, is content-addressed, and carries no bank or other-employee data', async () => {
    const { approval } = await f.controller.approve(f.req(APPROVER), runId);

    const slip = await f.payslips.payslip(
      f.req(EMP1_USER),
      runId,
      'e1111111-1111-4111-8111-111111111111',
    );

    expect(slip).toMatchObject({
      kind: 'PAYSLIP',
      employeeId: 'e1111111-1111-4111-8111-111111111111',
      runId,
      runVersion: 1,
      currency: 'ZAR',
      calculationDigest: approval.calculationDigest,
    });
    expect(slip.contentDigest).toMatch(/^sha256:/);
    expect(
      await f.payslips.payslip(
        f.req(EMP1_USER),
        runId,
        'e1111111-1111-4111-8111-111111111111',
      ),
    ).toEqual(slip);
    const text = JSON.stringify(slip);
    expect(text).not.toContain('payee-acct');
    expect(text).not.toContain('e2222222-2222-4222-8222-222222222222');
    expect(text).not.toContain('2000.00');
    expect(Object.keys(slip).sort()).toEqual([
      'calculationDigest',
      'contentDigest',
      'currency',
      'employeeId',
      'kind',
      'lines',
      'runId',
      'runVersion',
    ]);
  });

  it('FR-023: only the employee concerned or a holder of a payroll grant can read it; everyone else gets the same non-disclosing 404', async () => {
    await f.controller.approve(f.req(APPROVER), runId);

    expect(
      (
        await f.payslips.payslip(
          f.req(EMP1_USER),
          runId,
          'e1111111-1111-4111-8111-111111111111',
        )
      ).employeeId,
    ).toBe('e1111111-1111-4111-8111-111111111111');
    expect(
      (
        await f.payslips.payslip(
          f.req(APPROVER),
          runId,
          'e1111111-1111-4111-8111-111111111111',
        )
      ).employeeId,
    ).toBe('e1111111-1111-4111-8111-111111111111');

    const refusals = [
      () =>
        f.payslips.payslip(
          f.req(EMP2_USER),
          runId,
          'e1111111-1111-4111-8111-111111111111',
        ),
      () =>
        f.payslips.payslip(
          f.req(PREPARER),
          runId,
          'e1111111-1111-4111-8111-111111111111',
        ),
      () =>
        f.payslips.payslip(
          f.req(RECOVERY),
          runId,
          'e1111111-1111-4111-8111-111111111111',
        ),
      () => f.payslips.payslip(f.req(EMP1_USER), runId, 'no-such-employee'),
      () =>
        f.payslips.payslip(
          f.req(EMP1_USER, 'tenant-b'),
          runId,
          'e1111111-1111-4111-8111-111111111111',
        ),
    ];
    // payslip() is async: each refusal is a rejected promise, so await every
    // call (a sync try/catch never sees it and the rejection escapes).
    const outcomes: unknown[] = [];
    for (const call of refusals) {
      try {
        await call();
        outcomes.push('ISSUED');
      } catch (err) {
        outcomes.push(
          err instanceof NotFoundException ? err.getResponse() : err,
        );
      }
    }
    expect(outcomes).toEqual(refusals.map(() => ({ code: 'NOT_FOUND' })));
  });

  it('FR-023: a new approved version yields a new payslip bound to that version', async () => {
    await f.controller.approve(f.req(APPROVER), runId);
    const first = await f.payslips.payslip(
      f.req(EMP1_USER),
      runId,
      'e1111111-1111-4111-8111-111111111111',
    );
    const changed = await f.controller.sourceChange(f.req(PREPARER), runId, {
      members: createRunDto().members.map((m) =>
        m.employeeId === 'e1111111-1111-4111-8111-111111111111'
          ? { ...m, base: { amount: '1200.00', currency: 'ZAR' } }
          : m,
      ),
    });
    const nextRunId = changed.run?.runId ?? '';
    await f.controller.calculate(f.req(PREPARER), nextRunId);
    await f.controller.approve(f.req(APPROVER), nextRunId);

    const second = await f.payslips.payslip(
      f.req(EMP1_USER),
      nextRunId,
      'e1111111-1111-4111-8111-111111111111',
    );

    expect(second.runVersion).toBe(2);
    expect(second.contentDigest).not.toBe(first.contentDigest);
  });
});
