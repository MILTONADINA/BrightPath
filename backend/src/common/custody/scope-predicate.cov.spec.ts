import { scopePredicateDefects } from './scope-predicate.policy';

describe('scopePredicateDefects coverage gaps', () => {
  const contract = {
    operationId: 'op.test',
    tenantField: 'tenant_id',
    schoolField: null,
    resourceField: null,
  };
  const op = (where: Record<string, unknown>) => ({
    kind: 'READ' as const,
    where,
  });

  it('flags a blank expected tenant instead of trusting the caller', () => {
    expect(
      scopePredicateDefects(
        contract,
        { tenantId: ' ', schoolId: null, resourceId: null },
        op({ tenant_id: 't1' }),
      ),
    ).toEqual([{ dimension: 'TENANT', reason: 'EXPECTED_SCOPE_MISSING' }]);
  });

  it('flags a create whose tenant in data differs from the derived tenant', () => {
    expect(
      scopePredicateDefects(
        contract,
        { tenantId: 't1', schoolId: null, resourceId: null },
        { kind: 'WRITE', data: { tenant_id: 't2' } },
      ),
    ).toEqual([{ dimension: 'TENANT', reason: 'PREDICATE_MISMATCH' }]);
  });

  it('flags a create that omits the tenant', () => {
    expect(
      scopePredicateDefects(
        contract,
        { tenantId: 't1', schoolId: null, resourceId: null },
        { kind: 'WRITE', data: {} },
      ),
    ).toEqual([{ dimension: 'TENANT', reason: 'PREDICATE_MISSING' }]);
  });
});
