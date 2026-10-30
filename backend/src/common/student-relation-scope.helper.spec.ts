import { studentRelationScope } from './student-relation-scope.helper';

describe('studentRelationScope (INV-TENANCY-013)', () => {
  it('pins tenant, live student and the caller schools through the relation', () => {
    expect(
      studentRelationScope('t-1', {
        tenantWide: false,
        organizationIds: ['s-1', 's-2'],
      }),
    ).toEqual({
      students: {
        is: {
          tenant_id: 't-1',
          deleted_at: null,
          organization_id: { in: ['s-1', 's-2'] },
        },
      },
    });
  });

  it('a tenant-wide principal gets no school predicate but keeps the tenant', () => {
    expect(
      studentRelationScope('t-1', { tenantWide: true, organizationIds: [] }),
    ).toEqual({
      students: { is: { tenant_id: 't-1', deleted_at: null } },
    });
  });

  it('a scope with no schools matches nothing (empty IN), never everything', () => {
    expect(
      studentRelationScope('t-1', { tenantWide: false, organizationIds: [] })
        .students.is,
    ).toMatchObject({ organization_id: { in: [] } });
  });
});
