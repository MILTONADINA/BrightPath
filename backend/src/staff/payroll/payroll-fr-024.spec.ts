import { NotFoundException } from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  EMP1_USER,
  EMP2_USER,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

describe('payslip issue scoping (FR-024)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  it('FR-024: payslip never claims bank initiation or settlement and approval alone does not expose it to an unrelated employee', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    const calc = await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);

    const slip = await f.payslips.payslip(
      f.req(EMP1_USER),
      run.runId,
      'e1111111-1111-4111-8111-111111111111',
    );

    expect(slip.employeeId).toBe('e1111111-1111-4111-8111-111111111111');
    expect(slip.currency).toBe('ZAR');
    expect(slip.calculationDigest).toBe(calc.run.calculationDigest);
    expect(slip.lines.every((l) => l.kind)).toBe(true);
    expect(slip.lines.length).toBe(
      calc.result.lines.filter(
        (l) => l.employeeId === 'e1111111-1111-4111-8111-111111111111',
      ).length,
    );
    const text = JSON.stringify(slip).toLowerCase();
    expect(text).not.toContain('settle');
    expect(text).not.toContain('initiat');
    expect(text).not.toContain('accepted');
    expect(text).not.toContain('paid');

    // The approved run does not expose emp-1's slip to the unrelated employee.
    await expect(
      f.payslips.payslip(
        f.req(EMP2_USER),
        run.runId,
        'e1111111-1111-4111-8111-111111111111',
      ),
    ).rejects.toThrow(NotFoundException);
    // Another tenant cannot see the run at all.
    await expect(
      f.payslips.payslip(
        f.req(EMP1_USER, 'tenant-b'),
        run.runId,
        'e1111111-1111-4111-8111-111111111111',
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('FR-024: a payslip stops being issued once a source change invalidates the approval', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    expect(
      (
        await f.payslips.payslip(
          f.req(EMP1_USER),
          run.runId,
          'e1111111-1111-4111-8111-111111111111',
        )
      ).employeeId,
    ).toBe('e1111111-1111-4111-8111-111111111111');

    const changed = await f.controller.sourceChange(
      f.req(PREPARER),
      run.runId,
      {
        members: createRunDto().members.map((m) =>
          m.employeeId === 'e1111111-1111-4111-8111-111111111111'
            ? { ...m, base: { amount: '1200.00', currency: 'ZAR' } }
            : m,
        ),
      },
    );
    expect(changed.changed).toBe(true);

    await expect(
      f.payslips.payslip(
        f.req(EMP1_USER),
        run.runId,
        'e1111111-1111-4111-8111-111111111111',
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
