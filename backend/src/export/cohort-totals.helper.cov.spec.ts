import {
  buildCohortTotalsEnvelope,
  clampPageSize,
  cohortScopeDigest,
  cohortScopeWhere,
  supabaseLeafFilter,
} from './cohort-totals.helper';

const leaf = { tenantWide: false, organizationIds: ['org-b', 'org-a'] };

describe('cohort totals remaining branches', () => {
  it('requires a tenant and keeps a leaf predicate', () => {
    expect(() =>
      cohortScopeWhere('', { tenantWide: true, organizationIds: [] }),
    ).toThrow('tenant scope is required');
    expect(cohortScopeWhere('tenant-test-1', leaf)).toEqual({
      tenant_id: 'tenant-test-1',
      organization_id: { in: ['org-b', 'org-a'] },
    });
  });

  it('digests sorted leaves and filters', () => {
    const digest = cohortScopeDigest('tenant-test-1', leaf, { b: 1, a: 2 });
    expect(digest).toHaveLength(64);
    expect(digest).toBe(
      cohortScopeDigest('tenant-test-1', leaf, { a: 2, b: 1 }),
    );
  });

  it('clamps page size and labels snapshot amounts', () => {
    expect(clampPageSize(Number.NaN)).toBe(25);
    expect(clampPageSize(0)).toBe(1);
    const envelope = buildCohortTotalsEnvelope({
      pageCount: 1,
      scopeDigest: 'd',
      nextCursor: null,
      snapshot: { cohortTotal: 4, asOf: new Date('2026-01-01T00:00:00Z') },
      pageAmounts: [{ currency: 'KES', amount: '1.00' }],
      cohortAmounts: [{ currency: 'KES', amount: '4.00' }],
    });
    expect(envelope.completeness).toBe('SNAPSHOT');
    expect(envelope.cohort_amounts).toEqual([
      { label: 'COHORT_TOTAL', currency: 'KES', amount: '4.00' },
    ]);
    expect(() =>
      buildCohortTotalsEnvelope({
        pageCount: 0,
        scopeDigest: 'd',
        nextCursor: null,
        pageAmounts: [
          { currency: 'KES', amount: '1' },
          { currency: 'KES', amount: '2' },
        ],
      }),
    ).toThrow('one labelled amount per currency');
  });

  it('filters a scoped supabase caller with no schools to none', () => {
    expect(supabaseLeafFilter(undefined)).toEqual({ kind: 'NONE' });
    expect(
      supabaseLeafFilter({ tenantWide: true, organizationIds: [] }),
    ).toEqual({ kind: 'ALL' });
    expect(
      supabaseLeafFilter({ tenantWide: false, organizationIds: [] }),
    ).toEqual({ kind: 'NONE' });
    expect(supabaseLeafFilter(leaf)).toEqual({
      kind: 'IN',
      ids: ['org-b', 'org-a'],
    });
  });
});
