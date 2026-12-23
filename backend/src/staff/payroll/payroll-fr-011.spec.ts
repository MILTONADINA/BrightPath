import { UnprocessableEntityException } from '@nestjs/common';
import { oracleRateLine } from './payroll-oracle';
import { verifyLinesWithOracle } from './payroll-oracle-check';
import {
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

/** ZAR has two minor units; the fixture rule set rounds HALF_EVEN at 2 places. */
const MINOR = 2;
const MODE = 'HALF_EVEN' as const;

describe('payroll exact lines are oracle-verified and replay-stable (FR-011)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  it('FR-011: BP-PAYROLL-EXACT-LINE-AC-001 every calculated line through the route equals the independent BigInt oracle', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    const { result } = await f.controller.calculate(f.req(PREPARER), run.runId);

    const gross = new Map(
      result.lines
        .filter((l) => l.kind === 'EARNING')
        .map((l) => [l.employeeId, l.amount]),
    );
    const rate = { TAX: '0.1000', EMPLOYER_CONTRIBUTION: '0.0500' } as Record<
      string,
      string
    >;
    for (const line of result.lines) {
      if (line.kind === 'TAX' || line.kind === 'EMPLOYER_CONTRIBUTION') {
        const expected = oracleRateLine(
          gross.get(line.employeeId) ?? '0',
          rate[line.kind],
          MINOR,
          MODE,
        );
        expect(line.amount).toBe(expected);
      }
      if (line.kind === 'DEDUCTION') {
        expect(line.amount).toBe(oracleRateLine('5.00', '1', MINOR, MODE));
      }
    }
    expect(
      verifyLinesWithOracle({
        lines: result.lines,
        rules: [
          { id: 'tax-1', rate: '0.1000', flatAmount: null },
          { id: 'ded-1', rate: null, flatAmount: '5.00' },
          { id: 'con-1', rate: '0.0500', flatAmount: null },
        ],
        minorUnits: MINOR,
        mode: MODE,
      }),
    ).toEqual([]);
  });

  it('FR-011: the oracle reports a single tampered line by employee and kind, without any amount', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    const { result } = await f.controller.calculate(f.req(PREPARER), run.runId);
    const tampered = result.lines.map((l) =>
      l.kind === 'TAX' &&
      l.employeeId === 'e1111111-1111-4111-8111-111111111111'
        ? { ...l, amount: '100.01' }
        : l,
    );
    const mismatches = verifyLinesWithOracle({
      lines: tampered,
      rules: [
        { id: 'tax-1', rate: '0.1000', flatAmount: null },
        { id: 'ded-1', rate: null, flatAmount: '5.00' },
        { id: 'con-1', rate: '0.0500', flatAmount: null },
      ],
      minorUnits: MINOR,
      mode: MODE,
    });
    expect(mismatches).toEqual([
      {
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        kind: 'TAX',
        ruleId: 'tax-1',
      },
      {
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        kind: 'NET',
        ruleId: null,
      },
    ]);
  });

  it('FR-011: replay of the calculation returns the same content digest and lines', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    const first = await f.controller.calculate(f.req(PREPARER), run.runId);
    const replay = await f.controller.calculate(f.req(PREPARER), run.runId);
    expect(replay.result.contentDigest).toBe(first.result.contentDigest);
    expect(replay.result.lines).toEqual(first.result.lines);
  });

  it('FR-011: a JavaScript number amount is refused through the route and no result is returned', async () => {
    const dto = createRunDto();
    const emp1 = dto.members[0];
    // The DTO layer forbids numbers; this simulates a bypass that must still fail closed.
    Reflect.set(emp1.base, 'amount', 1000);
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    await expect(
      f.controller.calculate(f.req(PREPARER), run.runId),
    ).rejects.toThrow(UnprocessableEntityException);
    try {
      await f.controller.calculate(f.req(PREPARER), run.runId);
    } catch (err) {
      const body = (err as UnprocessableEntityException).getResponse();
      expect(body).toMatchObject({
        code: 'payroll.input_invalid',
        issues: [
          expect.objectContaining({
            path: 'e1111111-1111-4111-8111-111111111111.base',
            reason: 'MALFORMED',
          }),
        ],
      });
    }
  });

  it('FR-011: a changed source creates a new linked version with a different digest; the superseded run cannot be calculated', async () => {
    const dto = createRunDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    const before = await f.controller.calculate(f.req(PREPARER), run.runId);

    const changed = createRunDto().members;
    changed[0].base.amount = '1100.00';
    const change = await f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: changed,
    });
    expect(change.changed).toBe(true);
    expect(change.supersededRunId).toBe(run.runId);
    const successorId = change.run?.runId;
    if (!successorId) throw new Error('expected a linked successor version');

    const after = await f.controller.calculate(f.req(PREPARER), successorId);
    expect(after.result.contentDigest).not.toBe(before.result.contentDigest);
    await expect(
      f.controller.calculate(f.req(PREPARER), run.runId),
    ).rejects.toThrow();
  });

  it('BP-PAYROLL-EXACT-LINE-001 rounds an exact half-even tie correctly and the oracle detects binary-float rounding', async () => {
    const base = createRunDto();
    // A boundary fixture: 100.05 * 0.10 is an exact tie at 3 decimals (10.005).
    const run = await f.controller.createRun(f.req(PREPARER), {
      ...base,
      ruleSets: [
        {
          ...base.ruleSets[0],
          id: 'rs-za-boundary',
          rules: [
            { id: 'tax-boundary', kind: 'TAX', rate: '0.1', flatAmount: null },
          ],
        },
      ],
      members: [
        { ...base.members[0], base: { amount: '100.05', currency: 'ZAR' } },
      ],
    });
    const { result } = await f.controller.calculate(f.req(PREPARER), run.runId);
    const rules = [{ id: 'tax-boundary', rate: '0.1', flatAmount: null }];

    // Exact decimal HALF_EVEN rounds the tie down to 10.00; binary float leaves it above the tie.
    expect(result.lines.find((l) => l.kind === 'TAX')).toMatchObject({
      amount: '10.00',
      ruleId: 'tax-boundary',
    });
    expect(result.lines.find((l) => l.kind === 'NET')).toMatchObject({
      amount: '90.05',
    });
    expect(
      verifyLinesWithOracle({
        lines: result.lines,
        rules,
        minorUnits: MINOR,
        mode: MODE,
      }),
    ).toEqual([]);

    // A float-derived line rounds 10.005 to 10.01; the independent oracle rejects it.
    const floatTax = (Number('100.05') * Number('0.1')).toFixed(2);
    expect(floatTax).toBe('10.01');
    const floatLines = result.lines.map((line) =>
      line.kind === 'TAX' ? { ...line, amount: floatTax } : line,
    );
    expect(
      verifyLinesWithOracle({
        lines: floatLines,
        rules,
        minorUnits: MINOR,
        mode: MODE,
      }),
    ).toEqual([
      {
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        kind: 'TAX',
        ruleId: 'tax-boundary',
      },
      {
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        kind: 'NET',
        ruleId: null,
      },
    ]);
  });
});
