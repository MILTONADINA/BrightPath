import { PayrollRuleSet, resolvePayrollRuleSet } from './payroll-policy';

const base = (overrides: Partial<PayrollRuleSet> = {}): PayrollRuleSet => ({
  id: 'rs-ok',
  organizationId: 'school-a',
  countryCode: 'XX',
  currency: 'USD',
  status: 'APPROVED',
  effectiveFrom: '2026-01-01',
  effectiveTo: '2026-12-31',
  provenanceRef: 'authority:doc-7@v3',
  rounding: { minorUnits: 2, mode: 'HALF_EVEN' },
  coveredKinds: ['EARNING', 'DEDUCTION', 'TAX', 'CONTRIBUTION'],
  rules: [],
  ...overrides,
});

const scope = {
  organizationId: 'school-a',
  countryCode: 'XX',
  currency: 'USD',
  periodStart: '2026-03-01',
  periodEnd: '2026-03-31',
};

describe('US-29.1: payroll policy gate (no sample constants)', () => {
  it('FR-026: BP-PAYROLL-POLICY-AC-001 refuses with no approved rule set and exposes manual recovery', () => {
    const result = resolvePayrollRuleSet([], scope);
    expect(result).toEqual({
      ok: false,
      code: 'payroll.rule_set_unavailable',
      gaps: [{ reason: 'NO_APPROVED_RULE_SET', ruleSetId: null, kind: null }],
      manualRecovery: 'MANUAL_PAYROLL_FALLBACK',
    });
  });

  it('FR-026: BP-PAYROLL-POLICY-AC-001 names an expired rule set instead of using it', () => {
    const result = resolvePayrollRuleSet(
      [base({ effectiveTo: '2026-02-28' })],
      scope,
    );
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('expected refusal');
    expect(result.gaps).toEqual([
      { reason: 'EXPIRED', ruleSetId: 'rs-ok', kind: null },
    ]);
  });

  it('FR-026: BP-PAYROLL-POLICY-AC-001 names a rule set that is not yet effective', () => {
    const result = resolvePayrollRuleSet(
      [base({ effectiveFrom: '2026-04-01' })],
      scope,
    );
    if (result.ok) throw new Error('expected refusal');
    expect(result.gaps[0].reason).toBe('NOT_YET_EFFECTIVE');
  });

  it('FR-026: BP-PAYROLL-POLICY-AC-001 lists missing provenance, rounding and every undeclared rule kind', () => {
    const result = resolvePayrollRuleSet(
      [
        base({
          provenanceRef: null,
          rounding: null,
          coveredKinds: ['EARNING'],
        }),
      ],
      scope,
    );
    if (result.ok) throw new Error('expected refusal');
    expect(result.gaps.map((g) => g.reason)).toEqual([
      'PROVENANCE_MISSING',
      'ROUNDING_MISSING',
      'KIND_UNDECLARED',
      'KIND_UNDECLARED',
      'KIND_UNDECLARED',
    ]);
    expect(
      result.gaps
        .filter((g) => g.reason === 'KIND_UNDECLARED')
        .map((g) => g.kind),
    ).toEqual(['DEDUCTION', 'TAX', 'CONTRIBUTION']);
  });

  it('FR-026: BP-PAYROLL-POLICY-AC-001 control case with complete, current, approved provenance is not refused', () => {
    const result = resolvePayrollRuleSet([base()], scope);
    expect(result.ok).toBe(true);
  });

  it('FR-025: a tenant-wide rule set (organization NULL) matches by explicit IS NULL, and another school’s set never matches', () => {
    const tenantWide = resolvePayrollRuleSet(
      [base({ organizationId: null, id: 'rs-tenant' })],
      scope,
    );
    expect(tenantWide.ok).toBe(true);
    const otherSchool = resolvePayrollRuleSet(
      [base({ organizationId: 'school-b' })],
      scope,
    );
    expect(otherSchool.ok).toBe(false);
  });

  it('FR-025: a draft or retired rule set is never resolved', () => {
    const draft = resolvePayrollRuleSet([base({ status: 'DRAFT' })], scope);
    expect(draft.ok).toBe(false);
    if (draft.ok) throw new Error('expected refusal');
    expect(draft.gaps[0].reason).toBe('NO_APPROVED_RULE_SET');
  });
});
