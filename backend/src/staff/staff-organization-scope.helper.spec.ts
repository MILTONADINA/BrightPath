import { ForbiddenException } from '@nestjs/common';
import { staffOrganizationScopeWhere } from './staff-organization-scope.helper';

// staff.organization_id is REQUIRED: the predicate must never contain a NULL
// branch (Prisma rejects it -> HTTP 500) and must never widen to the tenant.
describe('staffOrganizationScopeWhere', () => {
  it('adds no predicate for a tenant-wide caller', () => {
    expect(
      staffOrganizationScopeWhere({ tenantWide: true, organizationIds: [] }),
    ).toEqual({});
  });

  it('confines a school-scoped caller without a NULL branch', () => {
    expect(
      staffOrganizationScopeWhere({
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).toEqual({ AND: [{ organization_id: { in: ['school-a'] } }] });
  });

  it('matches nothing for an empty scope', () => {
    expect(
      staffOrganizationScopeWhere({ tenantWide: false, organizationIds: [] }),
    ).toEqual({ AND: [{ organization_id: { in: [] } }] });
  });

  it('keeps the requested school AND the actor scope (never overwrites)', () => {
    expect(
      staffOrganizationScopeWhere(
        { tenantWide: false, organizationIds: ['school-a', 'school-b'] },
        'school-a',
      ),
    ).toEqual({
      organization_id: 'school-a',
      AND: [{ organization_id: { in: ['school-a', 'school-b'] } }],
    });
  });

  it('refuses a requested school outside the actor scope', () => {
    expect(() =>
      staffOrganizationScopeWhere(
        { tenantWide: false, organizationIds: ['school-a'] },
        'school-b',
      ),
    ).toThrow(ForbiddenException);
  });
});
