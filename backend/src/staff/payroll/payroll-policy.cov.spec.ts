import { resolvePayrollRuleSet, type PayrollRuleSet } from './payroll-policy';

const scope = {
  organizationId: 'school-a',
  countryCode: 'XX',
  currency: 'USD',
  periodStart: '2026-03-01',
  periodEnd: '2026-03-31',
};

function set(id: string): PayrollRuleSet {
  return {
    id,
    organizationId: 'school-a',
    countryCode: 'XX',
    currency: 'USD',
    status: 'APPROVED',
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    provenanceRef: 'authority:doc@v1',
    rounding: { minorUnits: 2, mode: 'HALF_UP' },
    coveredKinds: ['EARNING', 'DEDUCTION', 'TAX', 'CONTRIBUTION'],
    rules: [],
  };
}

describe('resolvePayrollRuleSet tie break', () => {
  it('picks the lexicographically first covering set', () => {
    const result = resolvePayrollRuleSet([set('rs-b'), set('rs-a')], scope);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.ruleSet.id).toBe('rs-a');
  });
});
