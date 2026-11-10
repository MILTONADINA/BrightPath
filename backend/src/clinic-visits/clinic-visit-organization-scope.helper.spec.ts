import { Prisma } from '@prisma/client';
import { clinicStudentScopeWhere } from './clinic-visit-organization-scope.helper';

describe('FR-010 clinicStudentScopeWhere', () => {
  it('predicates the visit leaf organization_id on the scoped school set', () => {
    expect(
      clinicStudentScopeWhere({
        tenantWide: false,
        organizationIds: ['school-1', 'school-2'],
      }),
    ).toEqual({ organization_id: { in: ['school-1', 'school-2'] } });
  });

  it('matches nothing for a school scope with no organizations', () => {
    expect(
      clinicStudentScopeWhere({ tenantWide: false, organizationIds: [] }),
    ).toEqual({ organization_id: { in: [] } });
  });

  it('adds no school predicate for tenant-wide scope', () => {
    expect(
      clinicStudentScopeWhere({ tenantWide: true, organizationIds: [] }),
    ).toEqual({});
  });

  it('never resolves a learner id set first (no student read, no materialisation)', () => {
    const where: Prisma.clinic_visitsWhereInput = clinicStudentScopeWhere({
      tenantWide: false,
      organizationIds: ['school-1'],
    });
    expect(where).not.toHaveProperty('student_id');
  });
});
