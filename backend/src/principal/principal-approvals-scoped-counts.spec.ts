import { PrincipalApprovalsService } from './principal-approvals.service';
import { requirePrincipalApprovalScope } from './principal-approval-scope.helper';
import { asPrisma } from '../common/testing/in-memory-where';

jest.mock('./principal-approval-scope.helper', () => ({
  requirePrincipalApprovalScope: jest.fn(),
}));
const scopeOf = requirePrincipalApprovalScope as jest.Mock;

function setup() {
  const prisma = {
    assessments: { count: jest.fn().mockResolvedValue(3) },
    leave_requests: { count: jest.fn().mockResolvedValue(2) },
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
    $queryRaw: jest.fn().mockResolvedValue([{ count: 5 }]),
  };
  return {
    prisma,
    svc: new PrincipalApprovalsService(asPrisma(prisma), {
      scopeFor: () => scopeOf(),
    }),
  };
}

describe('principal pending-approval counts follow the caller school scope', () => {
  beforeEach(() => scopeOf.mockReset());

  it('a school-scoped principal gets school-filtered counts and NO tenant-wide expense total', async () => {
    scopeOf.mockResolvedValue({
      tenantId: 't1',
      tenantWide: false,
      organizationIds: ['orgA'],
    });
    const { prisma, svc } = setup();
    await expect(svc.countsForUser('u1')).resolves.toEqual({
      assessments: 3,
      expenses: null,
      leaveRequests: 2,
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.assessments.count.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      classes: { is: { organization_id: { in: ['orgA'] } } },
    });
    expect(prisma.leave_requests.count.mock.calls[0][0].where).toMatchObject({
      organization_id: { in: ['orgA'] },
    });
  });

  it('a tenant-wide principal gets unfiltered counts including expenses', async () => {
    scopeOf.mockResolvedValue({
      tenantId: 't1',
      tenantWide: true,
      organizationIds: [],
    });
    const { prisma, svc } = setup();
    await expect(svc.countsForUser('u1')).resolves.toEqual({
      assessments: 3,
      expenses: 5,
      leaveRequests: 2,
    });
    expect(prisma.assessments.count.mock.calls[0][0].where).not.toHaveProperty(
      'classes',
    );
    expect(
      prisma.leave_requests.count.mock.calls[0][0].where,
    ).not.toHaveProperty('organization_id');
  });

  it('single-widget variants apply the same scope', async () => {
    scopeOf.mockResolvedValue({
      tenantId: 't1',
      tenantWide: false,
      organizationIds: ['orgA', 'orgB'],
    });
    const { prisma, svc } = setup();
    await expect(svc.assessmentsCountForUser('u1')).resolves.toEqual({
      count: 3,
    });
    await expect(svc.leaveRequestsCountForUser('u1')).resolves.toEqual({
      count: 2,
    });
    expect(
      prisma.assessments.count.mock.calls[0][0].where.classes.is.organization_id
        .in,
    ).toEqual(['orgA', 'orgB']);
    expect(
      prisma.leave_requests.count.mock.calls[0][0].where.organization_id.in,
    ).toEqual(['orgA', 'orgB']);
  });

  it('a caller whose scope cannot be resolved is refused before any count', async () => {
    scopeOf.mockRejectedValue(new Error('forbidden'));
    const { prisma, svc } = setup();
    await expect(svc.countsForUser('u1')).rejects.toThrow('forbidden');
    expect(prisma.assessments.count).not.toHaveBeenCalled();
  });
});
