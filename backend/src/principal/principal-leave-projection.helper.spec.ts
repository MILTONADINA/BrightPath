import { Test } from '@nestjs/testing';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { asPrisma } from '../common/testing/in-memory-where';
import { PrincipalApprovalsListController } from './principal-approvals-list.controller';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { PrincipalApprovalsService } from './principal-approvals.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  DENY_ALL_WORK_LEAVE_GRANTS,
  WORK_LEAVE_GRANTS,
} from '../common/capabilities/work-and-leave.capabilities';
import {
  pendingGovernedLeave,
  pendingGovernedLeaveWhere,
  requirePrincipalLeaveScope,
} from './principal-leave-projection.helper';

function setup() {
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    },
    leave_requests: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    staff: { findMany: jest.fn().mockResolvedValue([]) },
    staff_leave_requests: { findMany: jest.fn(), count: jest.fn() },
  };
  const grants = {
    scopeFor: jest
      .fn()
      .mockResolvedValue({ tenantWide: false, organizationIds: ['school-1'] }),
  };
  return { prisma, grants };
}
const scope = {
  tenantId: 'tenant-1',
  tenantWide: false,
  organizationIds: ['school-1'],
};
const row = {
  id: 'leave-1',
  staff_id: 'staff-1',
  organization_id: 'school-1',
  category: 'institution-category',
  start_date: new Date('2026-12-22'),
  end_date: new Date('2026-12-23'),
  created_at: new Date('2026-12-21'),
};

describe('J097 governed dashboard boundary', () => {
  it.each([null, { tenantWide: false, organizationIds: [] }])(
    'refuses missing or revoked grants (%j) without reading leave',
    async (grant) => {
      const { prisma, grants } = setup();
      grants.scopeFor.mockResolvedValue(grant);
      const service = new PrincipalApprovalsListService(
        asPrisma(prisma),
        grants,
      );
      await expect(
        service.pendingLeaveRequests('principal-1'),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED',
        }),
      });
      expect(prisma.leave_requests.findMany).not.toHaveBeenCalled();
      expect(prisma.staff_leave_requests.findMany).not.toHaveBeenCalled();
    },
  );

  it.each(['', 'caller-1'])(
    'refuses unresolved caller/tenant (%s)',
    async (actor) => {
      const { prisma, grants } = setup();
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        requirePrincipalLeaveScope(asPrisma(prisma), grants, actor),
      ).rejects.toMatchObject({ status: 403 });
      expect(grants.scopeFor).not.toHaveBeenCalled();
    },
  );

  it('does not turn a grant-provider outage into a clear queue', async () => {
    const { prisma, grants } = setup();
    grants.scopeFor.mockRejectedValue(new Error('grant source unavailable'));
    await expect(
      new PrincipalApprovalsService(
        asPrisma(prisma),
        grants,
      ).leaveRequestsCountForUser('caller-1'),
    ).rejects.toThrow('grant source unavailable');
    expect(prisma.leave_requests.count).not.toHaveBeenCalled();
  });

  it('ships deny-by-default bindings for both list and count', async () => {
    const { prisma } = setup();
    await expect(
      new PrincipalApprovalsListService(asPrisma(prisma)).pendingLeaveRequests(
        'admin-1',
      ),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      new PrincipalApprovalsService(asPrisma(prisma)).leaveRequestsCountForUser(
        'owner-1',
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(
      await DENY_ALL_WORK_LEAVE_GRANTS.scopeFor(
        'tenant-1',
        'admin-1',
        'employment.leave.read',
      ),
    ).toBeNull();
    expect(prisma.leave_requests.findMany).not.toHaveBeenCalled();
    expect(prisma.leave_requests.count).not.toHaveBeenCalled();
  });

  it('reads native policy-bound pending and appealed records under the named reader scope', async () => {
    const { prisma, grants } = setup();
    const service = new PrincipalApprovalsService(asPrisma(prisma), grants);
    await expect(
      service.leaveRequestsCountForUser('reader-1'),
    ).resolves.toEqual({ count: 0 });
    expect(grants.scopeFor).toHaveBeenCalledWith(
      'tenant-1',
      'reader-1',
      'employment.leave.read',
    );
    expect(prisma.leave_requests.count).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        organization_id: { in: ['school-1'] },
        provenance: 'NATIVE',
        policy_version_id: { not: null },
        state: { in: ['REQUESTED', 'APPEALED'] },
      },
    });
    expect(prisma.staff_leave_requests.count).not.toHaveBeenCalled();
    expect(pendingGovernedLeaveWhere('tenant-1', [])).toMatchObject({
      organization_id: { in: [] },
    });
  });

  it('returns an honest empty page without reading staff', async () => {
    const { prisma } = setup();
    await expect(
      pendingGovernedLeave(asPrisma(prisma), scope),
    ).resolves.toEqual([]);
    expect(prisma.staff.findMany).not.toHaveBeenCalled();
  });

  it('keeps count scope independent from an unrelated role scope', async () => {
    const { prisma, grants } = setup();
    grants.scopeFor.mockResolvedValue({
      tenantWide: true,
      organizationIds: [],
    });
    await new PrincipalApprovalsService(
      asPrisma(prisma),
      grants,
    ).leaveRequestsCountForUser('reader-1');
    expect(
      prisma.leave_requests.count.mock.calls[0][0].where,
    ).not.toHaveProperty('organization_id');
    prisma.leave_requests.findMany.mockResolvedValue([row]);
    await pendingGovernedLeave(asPrisma(prisma), {
      ...scope,
      tenantWide: true,
    });
    expect(
      prisma.leave_requests.findMany.mock.calls[0][0].where,
    ).not.toHaveProperty('organization_id');
  });
});

describe('J097 dashboard HTTP handoff', () => {
  let app: INestApplication;
  const { prisma, grants } = setup();
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PrincipalApprovalsListController],
      providers: [
        PrincipalApprovalsListService,
        { provide: PrismaService, useValue: prisma },
        { provide: WORK_LEAVE_GRANTS, useValue: grants },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: { sub: string } }>().user =
            { sub: 'reader-1' };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });

  it('transports only category/dates/identity and rechecks the grant on retry after revocation', async () => {
    prisma.leave_requests.findMany.mockResolvedValue([row]);
    prisma.staff.findMany.mockResolvedValue([
      {
        id: 'staff-1',
        organization_id: 'school-1',
        profiles: { full_name: 'Reader-visible person' },
      },
    ]);
    const response = await request(app.getHttpServer())
      .get('/principal/approvals/leave-requests')
      .expect(200);
    expect(response.body).toEqual([
      {
        id: 'leave-1',
        start_date: '2026-12-22T00:00:00.000Z',
        end_date: '2026-12-23T00:00:00.000Z',
        leave_type: 'institution-category',
        reason: '',
        status: 'pending',
        created_at: '2026-12-21T00:00:00.000Z',
        staff: { profiles: { full_name: 'Reader-visible person' } },
      },
    ]);
    expect(prisma.leave_requests.findMany).toHaveBeenCalledWith({
      where: pendingGovernedLeaveWhere('tenant-1', ['school-1']),
      select: {
        id: true,
        staff_id: true,
        organization_id: true,
        category: true,
        start_date: true,
        end_date: true,
        created_at: true,
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: 100,
    });
    expect(prisma.staff.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        id: { in: ['staff-1'] },
        organization_id: { in: ['school-1'] },
        deleted_at: null,
      },
      select: {
        id: true,
        organization_id: true,
        profiles: { select: { full_name: true } },
      },
      take: 100,
    });
    grants.scopeFor.mockResolvedValue(null);
    const denied = await request(app.getHttpServer())
      .get('/principal/approvals/leave-requests')
      .expect(403);
    expect(denied.body.code).toBe('WORK_LEAVE.CAPABILITY.NOT_GRANTED');
    expect(prisma.leave_requests.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.staff_leave_requests.findMany).not.toHaveBeenCalled();
  });
});
