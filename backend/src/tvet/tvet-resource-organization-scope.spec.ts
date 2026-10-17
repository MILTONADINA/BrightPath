import {
  attachmentOrganizationWhere,
  logbookOrganizationWhere,
  placementOrganizationWhere,
  tvetOrganizationCaller,
  unitInstructorOrganizationWhere,
} from './tvet-organization-scope.helper';

describe('TVET resource organization scope (INV-TENANCY-002)', () => {
  const schoolAScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };

  it('uses only the role rows that RolesGuard authorized for this route', () => {
    expect(
      tvetOrganizationCaller({
        authorizedRoleRows: [{ role: 'teacher', organization_id: 'school-a' }],
      }),
    ).toEqual({ organizationScope: schoolAScope });
  });

  it('scopes attachments through both the trainee and enrolled program', () => {
    expect(attachmentOrganizationWhere(schoolAScope)).toEqual({
      students: { organization_id: { in: ['school-a'] } },
      student_program_enrollments: {
        programs: { organization_id: { in: ['school-a'] } },
      },
    });
  });

  it('scopes logbooks through their attachment and both owning relations', () => {
    expect(logbookOrganizationWhere(schoolAScope)).toEqual({
      industry_attachments: attachmentOrganizationWhere(schoolAScope),
    });
  });

  it('scopes placements through the trainee organization', () => {
    expect(placementOrganizationWhere(schoolAScope)).toEqual({
      students: { organization_id: { in: ['school-a'] } },
    });
  });

  it('scopes unit-instructor assignments through both unit and staff schools', () => {
    expect(unitInstructorOrganizationWhere(schoolAScope)).toEqual({
      competency_units: {
        programs: { organization_id: { in: ['school-a'] } },
      },
      staff: { organization_id: { in: ['school-a'] } },
    });
  });

  it('preserves tenant-wide access only for an organization-null grant', () => {
    const tenantWide = { tenantWide: true, organizationIds: [] };
    expect(attachmentOrganizationWhere(tenantWide)).toEqual({});
    expect(logbookOrganizationWhere(tenantWide)).toEqual({});
    expect(placementOrganizationWhere(tenantWide)).toEqual({});
    expect(unitInstructorOrganizationWhere(tenantWide)).toEqual({});
  });
});
