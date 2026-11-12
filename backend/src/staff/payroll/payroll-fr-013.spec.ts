import { HttpException } from '@nestjs/common';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

/** Returns the stable refusal body (code and per-line issues) of a refused call. */
async function refusalOf(fn: () => unknown): Promise<Record<string, unknown>> {
  try {
    await fn();
  } catch (err) {
    if (err instanceof HttpException) {
      return err.getResponse() as Record<string, unknown>;
    }
    throw err;
  }
  throw new Error('expected a refusal');
}

describe('payroll inputs are validated under sign, currency and conversion policy (FR-013)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  it('FR-013: BP-PAYROLL-INPUT-VALIDATION-AC-001 retains a permitted signed correction exactly as signed', async () => {
    const dto = createRunDto();
    const members = dto.members.map((m) =>
      m.employeeId === 'emp-1'
        ? {
            ...m,
            adjustments: [{ id: 'adj-1', amount: '-50.00', currency: 'ZAR' }],
          }
        : m,
    );
    const run = await f.controller.createRun(f.req(PREPARER), { ...dto, members });

    const { result } = await f.controller.calculate(f.req(PREPARER), run.runId);
    const correction = result.lines.find(
      (l) => l.sourceRef === 'member:emp-1:adj:adj-1',
    );
    expect(correction).toMatchObject({
      employeeId: 'emp-1',
      kind: 'EARNING',
      amount: '-50.00',
      currency: 'ZAR',
    });
    // gross 950.00 less 10% tax (95.00) and a 5.00 deduction = net 850.00.
    expect(
      result.lines.find((l) => l.employeeId === 'emp-1' && l.kind === 'NET'),
    ).toMatchObject({ amount: '850.00' });
  });

  it('FR-013: BP-PAYROLL-INPUT-VALIDATION-AC-001 refuses a prohibited negative base with a per-line error and no partial result', async () => {
    const dto = createRunDto();
    const members = dto.members.map((m) =>
      m.employeeId === 'emp-1'
        ? { ...m, base: { amount: '-1000.00', currency: 'ZAR' } }
        : m,
    );
    const run = await f.controller.createRun(f.req(PREPARER), { ...dto, members });

    expect(
      await refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toMatchObject({
      code: 'payroll.input_invalid',
      issues: [
        {
          code: 'payroll.input_invalid',
          path: 'emp-1.base',
          reason: 'NEGATIVE_PROHIBITED',
        },
      ],
    });
    // Nothing was coerced to zero: the refused run has no calculation to approve.
    expect(
      await refusalOf(() => f.controller.approve(f.req(APPROVER), run.runId)),
    ).toMatchObject({ code: 'payroll.run_state_invalid' });
  });

  it('FR-013: BP-PAYROLL-INPUT-VALIDATION-AC-001 refuses a net that a correction drives below zero', async () => {
    const dto = createRunDto();
    const members = dto.members.map((m) =>
      m.employeeId === 'emp-1'
        ? {
            ...m,
            base: { amount: '100.00', currency: 'ZAR' },
            adjustments: [{ id: 'adj-1', amount: '-200.00', currency: 'ZAR' }],
          }
        : m,
    );
    const run = await f.controller.createRun(f.req(PREPARER), { ...dto, members });

    expect(
      await refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toMatchObject({
      code: 'payroll.input_invalid',
      issues: [
        {
          code: 'payroll.input_invalid',
          path: 'emp-1.gross',
          reason: 'NEGATIVE_PROHIBITED',
        },
      ],
    });
  });
});
