import {
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

describe('payroll calculation result is immutable, content-addressed and provenance-bearing (FR-010)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  it('FR-010: BP-PAYROLL-EXACT-LINE-AC-001 the result binds cohort version, rule set, effective window and rounding policy through the route', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    const { result } = await f.controller.calculate(f.req(PREPARER), run.runId);
    expect(result).toMatchObject({
      cohortVersion: 1,
      ruleSetId: 'rs-za-2026',
      provenanceRef: 'authority:sandbox-fixture@v1',
      currency: 'ZAR',
      policy: {
        minorUnits: 2,
        roundingMode: 'HALF_EVEN',
        effectiveFrom: '2026-01-01',
        effectiveTo: '2026-12-31',
      },
    });
    for (const line of result.lines) {
      expect(line.currency).toBe('ZAR');
      expect(line.amount).toMatch(/^-?\d+\.\d{2}$/);
      expect(line.sourceRef.length).toBeGreaterThan(0);
    }
  });

  it('FR-010: an issued result is frozen; a mutation attempt leaves the content and its digest unchanged', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    const { result } = await f.controller.calculate(f.req(PREPARER), run.runId);
    const digest = result.contentDigest;
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.lines)).toBe(true);
    expect(Object.isFrozen(result.lines[0])).toBe(true);
    expect(Reflect.set(result, 'contentDigest', 'sha256:forged')).toBe(false);
    expect(Reflect.set(result.lines[0], 'amount', '0.00')).toBe(false);
    expect(result.contentDigest).toBe(digest);
    const replay = await f.controller.calculate(f.req(PREPARER), run.runId);
    expect(replay.result.contentDigest).toBe(digest);
  });

  it('FR-010: a different rounding policy over the same inputs yields a different content address', async () => {
    const base = createRunDto();
    const halfEven = await f.controller.createRun(f.req(PREPARER), base);
    // Same period, same inputs and same rule-set id, but a different rounding
    // policy: a durable store holds one version-1 run per school period and one
    // digest per rule-set id, so the HALF_UP run lives in its own fixture.
    const g = await createPayrollFixture();
    try {
      const halfUp = await g.controller.createRun(g.req(PREPARER), {
        ...base,
        ruleSets: [
          {
            ...base.ruleSets[0],
            rounding: { minorUnits: 2, mode: 'HALF_UP' as const },
          },
        ],
      });
      const a = (await f.controller.calculate(f.req(PREPARER), halfEven.runId))
        .result;
      const b = (await g.controller.calculate(g.req(PREPARER), halfUp.runId))
        .result;
      expect(b.policy.roundingMode).toBe('HALF_UP');
      expect(b.contentDigest).not.toBe(a.contentDigest);
    } finally {
      g.restoreEnv();
    }
  });

  it('FR-010: a linked source version calculates under its own cohort version and a new digest', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    const before = (await f.controller.calculate(f.req(PREPARER), run.runId))
      .result;
    const members = createRunDto().members;
    members[0].base.amount = '1100.00';
    const change = await f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members,
    });
    const successorId = change.run?.runId;
    if (!successorId) throw new Error('expected a linked successor version');
    const after = (await f.controller.calculate(f.req(PREPARER), successorId))
      .result;
    expect(before.cohortVersion).toBe(1);
    expect(after.cohortVersion).toBe(2);
    expect(after.contentDigest).not.toBe(before.contentDigest);
  });

  it('BP-PAYROLL-EXACT-LINE-001 returns every earning, contribution, deduction, tax and net as a provenance-bearing currency decimal', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    const { result } = await f.controller.calculate(f.req(PREPARER), run.runId);

    expect(result).toMatchObject({
      cohortDigest: run.cohortDigest,
      cohortVersion: 1,
      ruleSetId: 'rs-za-2026',
      provenanceRef: 'authority:sandbox-fixture@v1',
      currency: 'ZAR',
      policy: {
        minorUnits: 2,
        roundingMode: 'HALF_EVEN',
        effectiveFrom: '2026-01-01',
        effectiveTo: '2026-12-31',
      },
    });

    // Every line of both employees, with its exact decimal amount, rule and source.
    expect(result.lines).toEqual([
      {
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        kind: 'DEDUCTION',
        amount: '5.00',
        currency: 'ZAR',
        ruleId: 'ded-1',
        sourceRef: 'rule:ded-1',
      },
      {
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        kind: 'EARNING',
        amount: '1000.00',
        currency: 'ZAR',
        ruleId: null,
        sourceRef: 'member:e1111111-1111-4111-8111-111111111111:base',
      },
      {
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        kind: 'EMPLOYER_CONTRIBUTION',
        amount: '50.00',
        currency: 'ZAR',
        ruleId: 'con-1',
        sourceRef: 'rule:con-1',
      },
      {
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        kind: 'NET',
        amount: '895.00',
        currency: 'ZAR',
        ruleId: null,
        sourceRef: 'member:e1111111-1111-4111-8111-111111111111:net',
      },
      {
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        kind: 'TAX',
        amount: '100.00',
        currency: 'ZAR',
        ruleId: 'tax-1',
        sourceRef: 'rule:tax-1',
      },
      {
        employeeId: 'e2222222-2222-4222-8222-222222222222',
        kind: 'DEDUCTION',
        amount: '5.00',
        currency: 'ZAR',
        ruleId: 'ded-1',
        sourceRef: 'rule:ded-1',
      },
      {
        employeeId: 'e2222222-2222-4222-8222-222222222222',
        kind: 'EARNING',
        amount: '2000.00',
        currency: 'ZAR',
        ruleId: null,
        sourceRef: 'member:e2222222-2222-4222-8222-222222222222:base',
      },
      {
        employeeId: 'e2222222-2222-4222-8222-222222222222',
        kind: 'EMPLOYER_CONTRIBUTION',
        amount: '100.00',
        currency: 'ZAR',
        ruleId: 'con-1',
        sourceRef: 'rule:con-1',
      },
      {
        employeeId: 'e2222222-2222-4222-8222-222222222222',
        kind: 'NET',
        amount: '1795.00',
        currency: 'ZAR',
        ruleId: null,
        sourceRef: 'member:e2222222-2222-4222-8222-222222222222:net',
      },
      {
        employeeId: 'e2222222-2222-4222-8222-222222222222',
        kind: 'TAX',
        amount: '200.00',
        currency: 'ZAR',
        ruleId: 'tax-1',
        sourceRef: 'rule:tax-1',
      },
    ]);
  });
});
