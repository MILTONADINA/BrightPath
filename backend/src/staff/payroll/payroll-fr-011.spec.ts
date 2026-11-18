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
      l.kind === 'TAX' && l.employeeId === 'emp-1'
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
      { employeeId: 'emp-1', kind: 'TAX', ruleId: 'tax-1' },
      { employeeId: 'emp-1', kind: 'NET', ruleId: null },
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
    await expect(f.controller.calculate(f.req(PREPARER), run.runId)).rejects.toThrow(
      UnprocessableEntityException,
    );
    try {
      await f.controller.calculate(f.req(PREPARER), run.runId);
    } catch (err) {
      const body = (err as UnprocessableEntityException).getResponse();
      expect(body).toMatchObject({
        code: 'payroll.input_invalid',
        issues: [
          expect.objectContaining({
            path: 'emp-1.base',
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
    await expect(f.controller.calculate(f.req(PREPARER), run.runId)).rejects.toThrow();
  });
});
