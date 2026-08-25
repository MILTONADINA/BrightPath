import {
  invoiceOrganizationWhere,
  paymentPlanOrganizationWhere,
  paymentOrganizationWhere,
  refundOrganizationWhere,
  studentOrganizationWhere,
} from './finance-organization-scope.helper';

describe('finance organization scope predicates', () => {
  const schoolScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const legacyStudentFallback = {
    organization_id: null,
    students: { is: { organization_id: { in: ['school-a'] } } },
  };
  const financialWhere = {
    AND: [
      {
        OR: [{ organization_id: { in: ['school-a'] } }, legacyStudentFallback],
      },
    ],
  };

  it('keeps invoice, payment and student reads inside the authorizing schools', () => {
    expect(invoiceOrganizationWhere(schoolScope)).toEqual(financialWhere);
    expect(paymentOrganizationWhere(schoolScope)).toEqual(financialWhere);
    expect(studentOrganizationWhere(schoolScope)).toEqual({
      organization_id: { in: ['school-a'] },
    });
    expect(paymentPlanOrganizationWhere(schoolScope)).toEqual({
      students: {
        is: { organization_id: { in: ['school-a'] } },
      },
    });
  });

  it('inherits refund scope from the immutable payment relation', () => {
    expect(refundOrganizationWhere(schoolScope)).toEqual({
      payments: { is: financialWhere },
    });
  });

  it('preserves tenant-wide access only for a tenant-wide role-row scope', () => {
    const tenantWide = { tenantWide: true, organizationIds: ['school-a'] };
    expect(invoiceOrganizationWhere(tenantWide)).toEqual({});
    expect(paymentOrganizationWhere(tenantWide)).toEqual({});
    expect(refundOrganizationWhere(tenantWide)).toEqual({});
    expect(paymentPlanOrganizationWhere(tenantWide)).toEqual({});
  });
});
