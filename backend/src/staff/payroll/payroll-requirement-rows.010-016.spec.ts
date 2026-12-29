import { oracleRateLine } from './payroll-oracle';
import { verifyLinesWithOracle } from './payroll-oracle-check';
import {
  PayrollInitiationAdapter,
  PayrollInitiationOutcome,
  PayrollInitiationRequest,
} from './payroll-initiation.adapter';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PAYROLL_ENV,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';
import { refusalOf } from './payroll-rows.spec-helper';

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

/** Replaces emp-1 only; emp-2 stays a complete ZAR control member. */
function withEmp1(patch: Record<string, unknown>) {
  const dto = createRunDto();
  return {
    ...dto,
    members: dto.members.map((m) =>
      m.employeeId === 'e1111111-1111-4111-8111-111111111111'
        ? { ...m, ...patch }
        : m,
    ),
  };
}

describe('feature 29 requirement rows FR-010..FR-016', () => {
  let f: PayrollFixture;
  beforeEach(async () => {
    f = await createPayrollFixture();
  });
  afterEach(() => f.restoreEnv());

  async function calculated(dto = createRunDto()) {
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    const calc = await f.controller.calculate(f.req(PREPARER), run.runId);
    return { run, calc, runId: run.runId };
  }

  it('BP-PAYROLL-EXACT-LINE-001 FR-010: the result is immutable and content-addressed, binding cohort, rule set, window, rounding and a provenance-bearing line for every kind', async () => {
    const { run, calc } = await calculated();
    const { result } = calc;
    expect(result).toMatchObject({
      cohortDigest: run.cohortDigest,
      ruleSetId: 'rs-za-2026',
      provenanceRef: 'authority:sandbox-fixture@v1',
      policy: { minorUnits: 2, roundingMode: 'HALF_EVEN' },
    });
    expect(result.contentDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Reflect.set(result.lines[0], 'amount', '0.00')).toBe(false);
    const kinds = new Set(result.lines.map((l) => l.kind));
    expect([...kinds].sort()).toEqual([
      'DEDUCTION',
      'EARNING',
      'EMPLOYER_CONTRIBUTION',
      'NET',
      'TAX',
    ]);
    for (const line of result.lines) {
      expect(line.currency).toBe('ZAR');
      expect(line.sourceRef.length).toBeGreaterThan(0);
      if (line.kind === 'TAX' || line.kind === 'DEDUCTION') {
        expect(line.ruleId).not.toBeNull();
      }
    }
  });

  it('BP-PAYROLL-EXACT-LINE-001 FR-011: lines equal the independent oracle, replay returns the same result, and a changed source makes a new linked version', async () => {
    const { runId, calc } = await calculated();
    const gross = new Map(
      calc.result.lines
        .filter((l) => l.kind === 'EARNING')
        .map((l) => [l.employeeId, l.amount]),
    );
    for (const line of calc.result.lines.filter((l) => l.kind === 'TAX')) {
      expect(line.amount).toBe(
        oracleRateLine(
          gross.get(line.employeeId) ?? '0',
          '0.1000',
          2,
          'HALF_EVEN',
        ),
      );
    }
    const rules = [
      { id: 'tax-1', rate: '0.1000', flatAmount: null },
      { id: 'ded-1', rate: null, flatAmount: '5.00' },
      { id: 'con-1', rate: '0.0500', flatAmount: null },
    ];
    const check = (lines: typeof calc.result.lines) =>
      verifyLinesWithOracle({ lines, rules, minorUnits: 2, mode: 'HALF_EVEN' });
    expect(check(calc.result.lines)).toEqual([]);
    // An injected float-rounding defect is detected by the oracle.
    const tampered = calc.result.lines.map((l) =>
      l.kind === 'TAX' &&
      l.employeeId === 'e1111111-1111-4111-8111-111111111111'
        ? { ...l, amount: '100.01' }
        : l,
    );
    expect(check(tampered)).toContainEqual({
      employeeId: 'e1111111-1111-4111-8111-111111111111',
      kind: 'TAX',
      ruleId: 'tax-1',
    });

    const replay = await f.controller.calculate(f.req(PREPARER), runId);
    expect(replay.result.contentDigest).toBe(calc.result.contentDigest);
    expect(f.db.__tables.payroll_calculations).toHaveLength(1);

    const change = await f.controller.sourceChange(f.req(PREPARER), runId, {
      members: withEmp1({ base: { amount: '1100.00', currency: 'ZAR' } })
        .members,
    });
    if (!change.changed || !change.run)
      throw new Error('expected a linked version');
    expect(change.run.version).toBe(2);
    const next = await f.controller.calculate(
      f.req(PREPARER),
      change.run.runId,
    );
    expect(next.result.contentDigest).not.toBe(calc.result.contentDigest);
  });

  it('BP-PAYROLL-EXACT-LINE-001 FR-012: calculation does not approve, issue, export, instruct or settle anything', async () => {
    const { runId, calc } = await calculated();
    expect(calc.effects).toEqual({
      approved: false,
      payslipIssued: false,
      exportIssued: false,
      providerInstructed: false,
      wageSettled: false,
    });
    expect(calc.run.status).toBe('CALCULATED');
    for (const table of [
      'payroll_approvals',
      'payroll_payslips',
      'payroll_exports',
      'payroll_instructions',
      'payroll_settlements',
    ] as const) {
      expect(f.db.__tables[table]).toEqual([]);
    }
    expect(
      await refusalOf(() =>
        f.exports.generateBankFile(f.actor(APPROVER), runId),
      ),
    ).toEqual({ status: 409, code: 'payroll.approval_stale' });
  });

  it('BP-PAYROLL-INPUT-VALIDATION-001 FR-013: a permitted signed correction is kept exactly and a prohibited negative is refused per line', async () => {
    const signed = await calculated(
      withEmp1({
        adjustments: [{ id: 'adj-1', amount: '-50.00', currency: 'ZAR' }],
      }),
    );
    expect(
      signed.calc.result.lines.find(
        (l) =>
          l.sourceRef ===
          'member:e1111111-1111-4111-8111-111111111111:adj:adj-1',
      ),
    ).toMatchObject({ kind: 'EARNING', amount: '-50.00', currency: 'ZAR' });

    const g = await createPayrollFixture();
    try {
      const run = await g.controller.createRun(
        g.req(PREPARER),
        withEmp1({ base: { amount: '-1000.00', currency: 'ZAR' } }),
      );
      let body: unknown;
      try {
        await g.controller.calculate(g.req(PREPARER), run.runId);
      } catch (e) {
        body = (e as { getResponse: () => unknown }).getResponse();
      }
      expect(body).toMatchObject({
        code: 'payroll.input_invalid',
        issues: [
          {
            path: 'e1111111-1111-4111-8111-111111111111.base',
            reason: 'NEGATIVE_PROHIBITED',
          },
        ],
      });
      expect(g.db.__tables.payroll_calculations).toEqual([]);
    } finally {
      g.restoreEnv();
    }
  });

  it('BP-PAYROLL-INPUT-VALIDATION-001 FR-014: another currency is never combined, and a missing amount is an actionable per-line error rather than zero', async () => {
    const usd = await f.controller.createRun(
      f.req(PREPARER),
      withEmp1({
        adjustments: [{ id: 'usd-bonus', amount: '200.00', currency: 'USD' }],
      }),
    );
    let body: unknown;
    try {
      await f.controller.calculate(f.req(PREPARER), usd.runId);
    } catch (e) {
      body = (e as { getResponse: () => unknown }).getResponse();
    }
    expect(body).toEqual({
      code: 'payroll.input_invalid',
      issues: [
        {
          code: 'payroll.input_invalid',
          path: 'e1111111-1111-4111-8111-111111111111.adjustments.usd-bonus',
          reason: 'CURRENCY_MISMATCH',
        },
      ],
    });
    expect(f.db.__tables.payroll_calculations).toEqual([]);

    const g = await createPayrollFixture();
    try {
      const run = await g.controller.createRun(
        g.req(PREPARER),
        withEmp1({ base: { currency: 'ZAR' } }),
      );
      let missing: unknown;
      try {
        await g.controller.calculate(g.req(PREPARER), run.runId);
      } catch (e) {
        missing = (e as { getResponse: () => unknown }).getResponse();
      }
      expect(missing).toMatchObject({
        issues: [
          {
            path: 'e1111111-1111-4111-8111-111111111111.base',
            reason: 'MISSING',
          },
        ],
      });
      expect(g.db.__tables.payroll_lines).toEqual([]);
    } finally {
      g.restoreEnv();
    }
  });

  it('BP-PAYROLL-PAYMENT-INITIATE-001 FR-015: initiation is its own admitted operation against approved instructions and a bank file activates no provider', async () => {
    const provider = new ProviderDouble(false);
    const g = await createPayrollFixture(PAYROLL_ENV, provider);
    try {
      const run = await g.controller.createRun(g.req(PREPARER), createRunDto());
      await g.controller.calculate(g.req(PREPARER), run.runId);
      expect(
        await refusalOf(() =>
          g.controller.createInstructions(g.req(APPROVER), run.runId, {
            intentId: 'intent-row015-a',
          }),
        ),
      ).toEqual({ status: 409, code: 'payroll.approval_stale' });
      await g.controller.approve(g.req(APPROVER), run.runId);
      await g.exports.generateBankFile(g.actor(APPROVER), run.runId);
      expect(provider.calls).toHaveLength(0);
      expect(g.db.__tables.payroll_instructions).toHaveLength(0);

      // D29-PERIOD-ONCE-005: a period with a file takes no instruction.
      expect(
        await refusalOf(() =>
          g.controller.createInstructions(g.req(APPROVER), run.runId, {
            intentId: 'intent-row015-b',
          }),
        ),
      ).toEqual({ status: 409, code: 'payroll.period_bank_file_exists' });
      expect(provider.calls).toHaveLength(0);
    } finally {
      g.restoreEnv();
    }

    // Initiation is its own operation, on a period with no file.
    const admitted = new ProviderDouble(false);
    const h = await createPayrollFixture(PAYROLL_ENV, admitted);
    try {
      const run = await h.controller.createRun(h.req(PREPARER), createRunDto());
      await h.controller.calculate(h.req(PREPARER), run.runId);
      await h.controller.approve(h.req(APPROVER), run.runId);
      expect(
        await h.controller.createInstructions(h.req(APPROVER), run.runId, {
          intentId: 'intent-row015-c',
        }),
      ).toEqual({ created: 2, instructions: 2 });
      expect(admitted.calls.map((c) => c.effectId)).toHaveLength(2);
    } finally {
      h.restoreEnv();
    }
  });

  it('BP-PAYROLL-PAYMENT-INITIATE-001 FR-016: a lost provider response keeps one intent INDETERMINATE and a retry never duplicates the wage payment', async () => {
    const provider = new ProviderDouble(true);
    const g = await createPayrollFixture(PAYROLL_ENV, provider);
    try {
      const run = await g.controller.createRun(g.req(PREPARER), createRunDto());
      await g.controller.calculate(g.req(PREPARER), run.runId);
      await g.controller.approve(g.req(APPROVER), run.runId);
      const body = { intentId: 'intent-row016-a' };
      await g.controller.createInstructions(g.req(APPROVER), run.runId, body);
      const effectIds = provider.calls.map((c) => c.effectId);
      for (const id of effectIds) expect(id).toMatch(UUID);
      expect(effectIds[0]).not.toBe(body.intentId);

      const replay = await g.controller.createInstructions(
        g.req(APPROVER),
        run.runId,
        body,
      );
      expect(replay.created).toBe(0);
      expect(provider.calls).toHaveLength(2);
      expect(g.db.__tables.payroll_instructions).toHaveLength(2);
      const summary = await g.controller.paymentSummary(
        g.req(APPROVER),
        run.runId,
      );
      expect(summary.instructions.map((i) => i.state)).toEqual([
        'INDETERMINATE',
        'INDETERMINATE',
      ]);
      expect(
        await refusalOf(() =>
          g.controller.createInstructions(g.req(APPROVER), run.runId, {
            intentId: 'intent-row016-b',
          }),
        ),
      ).toMatchObject({ status: 409 });
      expect(provider.calls).toHaveLength(2);
    } finally {
      g.restoreEnv();
    }
  });
});
