import {
  calculatePayroll,
  PayrollCalculationInput,
} from './payroll-calculation';
import * as oracle from './payroll-oracle-check';
import { PayrollRuleSet } from './payroll-policy';

const ruleSet = (over: Partial<PayrollRuleSet> = {}): PayrollRuleSet => ({
  id: 'rs-1',
  organizationId: 'school-a',
  countryCode: 'XX',
  currency: 'USD',
  status: 'APPROVED',
  effectiveFrom: '2026-01-01',
  effectiveTo: '2026-12-31',
  provenanceRef: 'authority:doc-7@v3',
  rounding: { minorUnits: 2, mode: 'HALF_EVEN' },
  coveredKinds: ['EARNING', 'DEDUCTION', 'TAX', 'CONTRIBUTION'],
  rules: [{ id: 'tax-1', kind: 'TAX', rate: '0.1000', flatAmount: null }],
  ...over,
});

const input = (
  rs: PayrollRuleSet,
  base: unknown = '100.00',
  adjustments: Array<{ id: string; amount?: unknown; currency?: unknown }> = [],
): PayrollCalculationInput => ({
  cohortDigest: 'sha256:c',
  ruleSet: rs,
  members: [
    {
      employeeId: 'emp-1',
      base: { amount: base, currency: 'USD' },
      adjustments,
    },
  ],
});

const issuesOf = (i: PayrollCalculationInput) => {
  const out = calculatePayroll(i);
  if (out.ok) throw new Error('expected refusal');
  return out.issues;
};

describe('payroll calculation refusals', () => {
  afterEach(() => jest.restoreAllMocks());

  it('throws a TypeError when the rule set has no resolved rounding policy', () => {
    expect(() =>
      calculatePayroll(input(ruleSet({ rounding: null } as never))),
    ).toThrow(TypeError);
  });

  it('refuses a malformed rate, a malformed flat amount, and rules with both or neither', () => {
    const issues = issuesOf(
      input(
        ruleSet({
          rules: [
            { id: 'r-rate', kind: 'TAX', rate: '1.5', flatAmount: null },
            {
              id: 'r-flat',
              kind: 'DEDUCTION',
              rate: null,
              flatAmount: '1.23456',
            },
            { id: 'r-both', kind: 'TAX', rate: '0.1', flatAmount: '1.00' },
          ],
        }),
      ),
    );
    expect(issues.map((i) => i.path)).toEqual(
      expect.arrayContaining([
        'rule.r-rate.rate',
        'rule.r-flat.flatAmount',
        'rule.r-both',
      ]),
    );
    expect(issues.find((i) => i.path === 'rule.r-rate.rate')?.reason).toBe(
      'MALFORMED',
    );
  });

  it('names an unparseable adjustment instead of computing', () => {
    const issues = issuesOf(
      input(ruleSet(), '100.00', [
        { id: 'adj-1', amount: 'abc', currency: 'USD' },
      ]),
    );
    expect(issues.map((i) => i.path)).toContain('emp-1.adjustments.adj-1');
  });

  it('refuses when a correction drives gross negative', () => {
    const issues = issuesOf(
      input(ruleSet(), '10.00', [
        { id: 'adj-1', amount: '-50.00', currency: 'USD' },
      ]),
    );
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.some((i) => i.path.startsWith('emp-1'))).toBe(true);
  });

  it('refuses when deductions exceed gross (negative net)', () => {
    const issues = issuesOf(
      input(
        ruleSet({
          rules: [
            { id: 'ded', kind: 'DEDUCTION', rate: null, flatAmount: '500.00' },
          ],
        }),
        '10.00',
      ),
    );
    expect(issues.length).toBeGreaterThan(0);
  });

  it('fails closed with ORACLE_MISMATCH when the independent oracle disagrees', () => {
    jest
      .spyOn(oracle, 'verifyLinesWithOracle')
      .mockReturnValue([{ employeeId: 'emp-1', kind: 'TAX' }] as never);
    const out = calculatePayroll(input(ruleSet()));
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.issues).toEqual([
      expect.objectContaining({ path: 'emp-1.TAX', reason: 'ORACLE_MISMATCH' }),
    ]);
  });

  it('passes HALF_UP to the oracle when the policy rounds half up', () => {
    const spy = jest
      .spyOn(oracle, 'verifyLinesWithOracle')
      .mockReturnValue([{ employeeId: 'e', kind: 'TAX' }] as never);
    calculatePayroll(
      input(ruleSet({ rounding: { minorUnits: 2, mode: 'HALF_UP' } })),
    );
    expect(spy.mock.calls[0][0].mode).toBe('HALF_UP');
    expect(spy.mock.calls[0][0].minorUnits).toBe(2);
  });
  it('names a currency mismatch and a duplicate adjustment id', () => {
    const mismatch = issuesOf(
      input(ruleSet(), '100.00', [
        { id: 'a1', amount: '1.00', currency: 'EUR' },
      ]),
    );
    expect(mismatch).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: 'emp-1.adjustments.a1',
          reason: 'CURRENCY_MISMATCH',
        }),
      ]),
    );
    const dup = issuesOf(
      input(ruleSet(), '100.00', [
        { id: 'a1', amount: '1.00', currency: 'USD' },
        { id: 'a1', amount: '2.00', currency: 'USD' },
      ]),
    );
    expect(dup.map((i) => i.path)).toContain('emp-1.adjustments.a1');
  });

  it('computes members in employee-id order', () => {
    const i = input(ruleSet());
    i.members = [
      {
        employeeId: 'emp-b',
        base: { amount: '10.00', currency: 'USD' },
        adjustments: [],
      },
      {
        employeeId: 'emp-a',
        base: { amount: '10.00', currency: 'USD' },
        adjustments: [],
      },
    ];
    const out = calculatePayroll(i);
    if (!out.ok) throw new Error('expected result');
    expect(out.result.lines[0].employeeId).toBe('emp-a');
  });
});
