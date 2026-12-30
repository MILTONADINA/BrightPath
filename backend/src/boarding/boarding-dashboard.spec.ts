import {
  CanActivate,
  ExecutionContext,
  INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BoardingDashboardController } from './boarding-dashboard.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DORMITORY_DASHBOARD_NOTICE } from './boarding-dormitory-dashboard.helper';

const DORM = '40000000-0000-4000-8000-000000000001';
const authenticate: CanActivate = {
  canActivate: (context: ExecutionContext) => {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    req.user = { tenant_id: 'tenant-1', sub: 'user-1' };
    req.organizationScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };
    return true;
  },
};

describe('US-06.1 / FR-001 dormitory dashboard (BP-BOARDING-CUSTODY-001)', () => {
  let app: INestApplication;
  const prisma = {
    dormitories: { findFirst: jest.fn() },
    dormitory_rooms: { count: jest.fn() },
    bed_allocations: { count: jest.fn() },
    exeat_requests: { count: jest.fn() },
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [BoardingDashboardController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authenticate)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.dormitories.findFirst.mockResolvedValue({
      id: DORM,
      name: 'Hall A',
      capacity: 12,
    });
    // Called in this order by getDormitoryDashboard: rooms, placements,
    // pending leave, leave not returned, overdue not arrived.
    prisma.dormitory_rooms.count.mockResolvedValueOnce(3);
    prisma.bed_allocations.count.mockResolvedValueOnce(5);
    prisma.exeat_requests.count
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);
  });

  it('US-06.1 returns counts and the safeguarding notice, with no learner, welfare, health or conduct field', async () => {
    const res = await request(app.getHttpServer()).get(
      `/boarding/dormitories/${DORM}/dashboard`,
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      dormitory_id: DORM,
      name: 'Hall A',
      notice: DORMITORY_DASHBOARD_NOTICE,
      counts: {
        capacity: 12,
        rooms: 3,
        placements: 5,
        pending_leave_requests: 2,
        leave_not_returned: 1,
        overdue_not_arrived: 0,
      },
      physical_state_counts: { NOT_RECORDED: 5 },
    });
    expect(JSON.stringify(res.body)).not.toMatch(
      /welfare|health|medical|clinical|conduct|counsel|guardian|phone|first_name|last_name/i,
    );
  });

  it('FR-001 placements are reported as NOT_RECORDED presence, never as present or absent', async () => {
    const res = await request(app.getHttpServer()).get(
      `/boarding/dormitories/${DORM}/dashboard`,
    );

    expect(res.body.physical_state_counts).toEqual({ NOT_RECORDED: 5 });
    expect(res.body.physical_state_counts).not.toHaveProperty('PRESENT');
    expect(res.body.physical_state_counts).not.toHaveProperty('ABSENT');
  });

  it('US-06.1 a dormitory outside the actor scope is not found and no count runs', async () => {
    prisma.dormitories.findFirst.mockResolvedValueOnce(null);

    const res = await request(app.getHttpServer()).get(
      `/boarding/dormitories/${DORM}/dashboard`,
    );

    expect(res.status).toBe(404);
    expect(prisma.bed_allocations.count).not.toHaveBeenCalled();
    expect(prisma.exeat_requests.count).not.toHaveBeenCalled();
  });

  it('US-06.1 every dashboard query carries the tenant and school predicate', async () => {
    await request(app.getHttpServer()).get(
      `/boarding/dormitories/${DORM}/dashboard`,
    );

    expect(prisma.dormitories.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: DORM,
          tenant_id: 'tenant-1',
          organization_id: { in: ['school-a'] },
        }),
      }),
    );
    for (const call of prisma.exeat_requests.count.mock.calls) {
      expect(call[0].where).toEqual(
        expect.objectContaining({ tenant_id: 'tenant-1' }),
      );
    }
    expect(prisma.bed_allocations.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: 'tenant-1',
        dormitory_id: DORM,
      }),
    });
  });
  it('BP-BOARDING-RETURN-001 leave not returned counts only learners who departed, and overdue only those past their return time', async () => {
    const before = Date.now();
    await request(app.getHttpServer()).get(
      `/boarding/dormitories/${DORM}/dashboard`,
    );
    const [, notReturned, overdue] = prisma.exeat_requests.count.mock.calls.map(
      (c) => c[0].where,
    );
    // Approved leave that has not departed is not "not returned": the learner
    // is still in custody here. A departed leave with no sign-in is.
    expect(notReturned).toEqual(
      expect.objectContaining({ status: 'departed', sign_in_time: null }),
    );
    expect(overdue).toEqual(
      expect.objectContaining({ status: 'departed', sign_in_time: null }),
    );
    expect(overdue.leave_end.lt.getTime()).toBeGreaterThanOrEqual(before);
    expect(notReturned).not.toHaveProperty('leave_end');
  });
});
