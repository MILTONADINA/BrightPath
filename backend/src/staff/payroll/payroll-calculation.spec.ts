import {
  calculatePayroll,
  PayrollCalculationInput,
} from './payroll-calculation';
import { oracleRateLine } from './payroll-oracle';
import { PayrollRuleSet } from './payroll-policy';

const ruleSet = (overrides: Partial<PayrollRuleSet> = {}): PayrollRuleSet => ({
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
  rules: [
    { id: 'tax-1', kind: 'TAX', rate: '0.1000', flatAmount: null },
    { id: 'ded-1', kind: 'DEDUCTION', rate: null, flatAmount: '5.00' },
    { id: 'con-1', kind: 'CONTRIBUTION', rate: '0.0500', flatAmount: null },
  ],
  ...overrides,
});

const input = (
  base: string,
  rs: PayrollRuleSet = ruleSet(),
): PayrollCalculationInput => ({
  cohortDigest: 'sha256:cohort',
  ruleSet: rs,
  members: [
    {
      employeeId: 'emp-1',
      base: { amount: base, currency: 'USD' },
      adjustments: [],
    },
  ],
});

describe('payroll calculation (exact lines)', () => {
  it('FR-010: every line is a currency-bearing exact decimal with rule and source provenance, and net is exact', () => {
    const outcome = calculatePayroll(input('1000.00'));
    if (!outcome.ok) throw new Error('expected a calculation');
    const lines = outcome.result.lines;
    expect(lines.every((l) => l.currency === 'USD')).toBe(true);
    expect(lines.every((l) => /^-?\d+\.\d{2}$/.test(l.amount))).toBe(true);
    expect(lines.every((l) => l.sourceRef.length > 0)).toBe(true);
    const byKind = Object.fromEntries(lines.map((l) => [l.kind, l.amount]));
    expect(byKind).toMatchObject({
      EARNING: '1000.00',
      TAX: '100.00',
      DEDUCTION: '5.00',
      EMPLOYER_CONTRIBUTION: '50.00',
      NET: '895.00',
    });
    expect(lines.find((l) => l.kind === 'TAX')?.ruleId).toBe('tax-1');
  });

  it('FR-011: the independent BigInt oracle matches a half-even tie that a float defect would get wrong', () => {
    // 10.10 * 0.0500 = 0.505 exactly; half-even at 2dp gives 0.50.
    const oracle = oracleRateLine('10.10', '0.0500', 2, 'HALF_EVEN');
    expect(oracle).toBe('0.50');
    const outcome = calculatePayroll({
      cohortDigest: 'sha256:cohort',
      ruleSet: ruleSet({
        coveredKinds: ['EARNING', 'DEDUCTION', 'TAX', 'CONTRIBUTION'],
        rules: [
          {
            id: 'con-1',
            kind: 'CONTRIBUTION',
            rate: '0.0500',
            flatAmount: null,
          },
        ],
      }),
      members: [
        {
          employeeId: 'emp-1',
          base: { amount: '10.10', currency: 'USD' },
          adjustments: [],
        },
      ],
    });
    if (!outcome.ok) throw new Error('expected a calculation');
    const contribution = outcome.result.lines.find(
      (l) => l.kind === 'EMPLOYER_CONTRIBUTION',
    );
    expect(contribution?.amount).toBe(oracle);
    // Injected defect: float arithmetic with Math.round yields 0.51 and must be detected.
    const floatDefect = (Math.round(10.1 * 0.05 * 100) / 100).toFixed(2);
    expect(floatDefect).not.toBe(oracle);
  });

  it('FR-011: oracle agrees with the calculator on boundary amounts, including rate and rounding mode', () => {
    const cases: Array<[string, string, string]> = [
      ['33.33', '0.1000', 'HALF_UP'],
      ['0.01', '0.5000', 'HALF_EVEN'],
      ['999999.99', '0.0001', 'HALF_UP'],
    ];
    for (const [base, rate, mode] of cases) {
      const rs = ruleSet({
        rounding: { minorUnits: 2, mode: mode as 'HALF_UP' | 'HALF_EVEN' },
        rules: [{ id: 'tax-1', kind: 'TAX', rate, flatAmount: null }],
      });
      const outcome = calculatePayroll(input(base, rs));
      if (!outcome.ok) throw new Error('expected a calculation');
      const tax = outcome.result.lines.find((l) => l.kind === 'TAX')?.amount;
      expect(tax).toBe(
        oracleRateLine(base, rate, 2, mode as 'HALF_UP' | 'HALF_EVEN'),
      );
    }
  });

  it('FR-012: calculation returns only computed fields and does not mutate its inputs', () => {
    const source = input('1000.00');
    const before = JSON.stringify(source);
    const outcome = calculatePayroll(source);
    if (!outcome.ok) throw new Error('expected a calculation');
    expect(Object.keys(outcome.result).sort()).toEqual(
      [
        'contentDigest',
        'currency',
        'cohortDigest',
        'cohortVersion',
        'lines',
        'policy',
        'provenanceRef',
        'ruleSetId',
      ].sort(),
    );
    const serialized = JSON.stringify(outcome.result).toLowerCase();
    for (const forbidden of [
      'approved',
      'paid',
      'settled',
      'payslip',
      'instruction',
      'export',
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
    expect(JSON.stringify(source)).toBe(before);
  });

  it('FR-010: replay returns the same content digest and a changed base returns a new one', () => {
    const first = calculatePayroll(input('1000.00'));
    const replay = calculatePayroll(input('1000.00'));
    const changed = calculatePayroll(input('1000.01'));
    if (!first.ok || !replay.ok || !changed.ok)
      throw new Error('expected calculations');
    expect(replay.result.contentDigest).toBe(first.result.contentDigest);
    expect(changed.result.contentDigest).not.toBe(first.result.contentDigest);
  });

  it('FR-011: refuses JavaScript numbers, extra precision, both rate and flat, and negative base', () => {
    const numberInput = calculatePayroll({
      cohortDigest: 'c',
      ruleSet: ruleSet(),
      members: [
        {
          employeeId: 'e',
          base: { amount: 1000 as unknown as string, currency: 'USD' },
          adjustments: [],
        },
      ],
    });
    expect(numberInput.ok).toBe(false);
    const precision = calculatePayroll(input('1000.001'));
    expect(precision.ok).toBe(false);
    const negative = calculatePayroll(input('-1.00'));
    expect(!negative.ok && negative.issues[0].reason).toBe(
      'NEGATIVE_PROHIBITED',
    );
    const both = calculatePayroll(
      input(
        '1000.00',
        ruleSet({
          rules: [{ id: 'x', kind: 'TAX', rate: '0.1', flatAmount: '1.00' }],
        }),
      ),
    );
    expect(!both.ok && both.issues[0].reason).toBe('MALFORMED');
  });

  it('FR-011: the Decimal calculator and the BigInt oracle agree on a grid of bases, rates and modes', () => {
    for (const base of ['10.00', '10.10', '0.01', '1234.56']) {
      for (const rate of ['0.0500', '0.1000', '0.3333']) {
        for (const mode of ['HALF_EVEN', 'HALF_UP'] as const) {
          const rs = ruleSet({
            rounding: { minorUnits: 2, mode },
            rules: [
              { id: 'con-1', kind: 'CONTRIBUTION', rate, flatAmount: null },
            ],
          });
          const outcome = calculatePayroll(input(base, rs));
          if (!outcome.ok) throw new Error('expected a calculation');
          const line = outcome.result.lines.find(
            (l) => l.kind === 'EMPLOYER_CONTRIBUTION',
          );
          expect(line?.amount).toBe(oracleRateLine(base, rate, 2, mode));
        }
      }
    }
  });
});
