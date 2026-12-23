import { HttpException } from '@nestjs/common';
import { PayrollAmountDto } from '../dto/payroll.dto';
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

describe('payroll never combines or converts currencies and names each bad input (FR-014)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  /** Replaces emp-1 only; emp-2 stays a complete ZAR control member. */
  function withEmp1(
    patch: Partial<{
      base: PayrollAmountDto;
      adjustments: Array<{ id: string; amount: string; currency: string }>;
    }>,
  ) {
    const dto = createRunDto();
    const members = dto.members.map((m) =>
      m.employeeId === 'e1111111-1111-4111-8111-111111111111'
        ? { ...m, ...patch }
        : m,
    );
    return { ...dto, members };
  }

  it('FR-014: BP-PAYROLL-INPUT-VALIDATION-AC-001 refuses an other-currency adjustment and never converts it', async () => {
    const run = await f.controller.createRun(
      f.req(PREPARER),
      withEmp1({
        adjustments: [{ id: 'usd-bonus', amount: '200.00', currency: 'USD' }],
      }),
    );

    expect(
      await refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toEqual({
      code: 'payroll.input_invalid',
      issues: [
        {
          code: 'payroll.input_invalid',
          path: 'e1111111-1111-4111-8111-111111111111.adjustments.usd-bonus',
          reason: 'CURRENCY_MISMATCH',
        },
      ],
    });
    expect(
      await refusalOf(() => f.controller.approve(f.req(APPROVER), run.runId)),
    ).toMatchObject({ code: 'payroll.run_state_invalid' });
  });

  it('FR-014: BP-PAYROLL-INPUT-VALIDATION-AC-001 refuses an other-currency base with a per-line error', async () => {
    const run = await f.controller.createRun(
      f.req(PREPARER),
      withEmp1({ base: { amount: '1000.00', currency: 'USD' } }),
    );

    expect(
      await refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toMatchObject({
      issues: [
        {
          path: 'e1111111-1111-4111-8111-111111111111.base',
          reason: 'CURRENCY_MISMATCH',
        },
      ],
    });
  });

  it('FR-014: BP-PAYROLL-INPUT-VALIDATION-AC-001 returns actionable per-line errors for a missing amount, coerced to nothing', async () => {
    // A base with no amount is a missing input, never a zero.
    const run = await f.controller.createRun(
      f.req(PREPARER),
      withEmp1({ base: { currency: 'ZAR' } as PayrollAmountDto }),
    );

    expect(
      await refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toMatchObject({
      issues: [
        {
          path: 'e1111111-1111-4111-8111-111111111111.base',
          reason: 'MISSING',
        },
      ],
    });
  });

  it('FR-014: BP-PAYROLL-INPUT-VALIDATION-AC-001 refuses conflicting duplicate adjustment ids', async () => {
    const run = await f.controller.createRun(
      f.req(PREPARER),
      withEmp1({
        adjustments: [
          { id: 'adj-1', amount: '10.00', currency: 'ZAR' },
          { id: 'adj-1', amount: '20.00', currency: 'ZAR' },
        ],
      }),
    );

    expect(
      await refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toMatchObject({
      issues: [
        {
          path: 'e1111111-1111-4111-8111-111111111111.adjustments.adj-1',
          reason: 'CONFLICTING',
        },
      ],
    });
  });

  it('FR-014: BP-PAYROLL-INPUT-VALIDATION-AC-001 refuses calculation on a stale superseded version', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    const changed = await f.controller.sourceChange(
      f.req(PREPARER),
      run.runId,
      {
        members: dto.members.map((m) =>
          m.employeeId === 'e1111111-1111-4111-8111-111111111111'
            ? { ...m, base: { amount: '1200.00', currency: 'ZAR' } }
            : m,
        ),
      },
    );
    if (!changed.changed) throw new Error('expected a source change');

    expect(
      await refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toMatchObject({ code: 'payroll.run_state_invalid' });
  });

  it('FR-014: BP-PAYROLL-INPUT-VALIDATION-AC-001 control: complete same-currency inputs are not refused', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    const { result } = await f.controller.calculate(f.req(PREPARER), run.runId);
    expect(result.currency).toBe('ZAR');
    expect(
      result.lines.filter((l) => l.kind === 'NET').map((l) => l.employeeId),
    ).toEqual([
      'e1111111-1111-4111-8111-111111111111',
      'e2222222-2222-4222-8222-222222222222',
    ]);
  });

  it('BP-PAYROLL-INPUT-VALIDATION-001 names every cross-currency line and converts nothing', async () => {
    const dto = createRunDto();
    const members = dto.members.map((m) =>
      m.employeeId === 'e1111111-1111-4111-8111-111111111111'
        ? { ...m, base: { amount: '1000.00', currency: 'USD' } }
        : {
            ...m,
            adjustments: [
              { id: 'usd-bonus', amount: '200.00', currency: 'USD' },
            ],
          },
    );
    const run = await f.controller.createRun(f.req(PREPARER), {
      ...dto,
      members,
    });

    // Each offending input is named on its own line; neither is combined or converted.
    expect(
      await refusalOf(() => f.controller.calculate(f.req(PREPARER), run.runId)),
    ).toEqual({
      code: 'payroll.input_invalid',
      issues: [
        {
          code: 'payroll.input_invalid',
          path: 'e1111111-1111-4111-8111-111111111111.base',
          reason: 'CURRENCY_MISMATCH',
        },
        {
          code: 'payroll.input_invalid',
          path: 'e2222222-2222-4222-8222-222222222222.adjustments.usd-bonus',
          reason: 'CURRENCY_MISMATCH',
        },
      ],
    });
    // Nothing was coerced or partly stored: no calculation and no line exists.
    expect(f.db.__tables.payroll_calculations).toEqual([]);
    expect(f.db.__tables.payroll_lines).toEqual([]);
  });
});
