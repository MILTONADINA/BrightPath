import {
  studentReadRelation,
  studentRelationScope,
} from './student-relation-scope.helper';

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

describe('studentReadRelation (INV-TENANCY-013, route-derived read scope)', () => {
  it('pins tenant, live student and the route-derived school predicate', () => {
    expect(
      studentReadRelation('t-1', { organization_id: { in: ['s-1'] } }),
    ).toEqual({
      students: {
        is: {
          tenant_id: 't-1',
          deleted_at: null,
          organization_id: { in: ['s-1'] },
        },
      },
    });
  });

  it('a learner-only read scope of {} still keeps the tenant and the live-student filter', () => {
    expect(studentReadRelation('t-1', {})).toEqual({
      students: { is: { tenant_id: 't-1', deleted_at: null } },
    });
  });

  it('carries the read scope into the relation, never a tenant-wide match', () => {
    const relation = studentReadRelation('t-2', { id: 'student-9' });
    expect(relation.students.is).toMatchObject({
      tenant_id: 't-2',
      id: 'student-9',
    });
    expect(relation.students.is.deleted_at).toBeNull();
  });
});
