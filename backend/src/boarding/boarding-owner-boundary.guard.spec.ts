import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  Logger,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { BoardingCateringController } from './boarding-catering.controller';
import { BoardingCateringService } from './boarding-catering.service';
import { BoardingHostelsController } from './boarding-hostels.controller';
import { BoardingHostelsService } from './boarding-hostels.service';
import { BoardingMessController } from './boarding-mess.controller';
import { BoardingService } from './boarding.service';

/** Q1/Q2: exercise actual Nest guards, services and redacted error transport. */
describe('owner-bound boarding availability is not inferred from stored rows', () => {
  let app: INestApplication;
  const queryRaw = jest.fn();
  const hostels = jest.fn();
  const createMessBill = jest.fn();
  const updateMessBill = jest.fn();
  const findMessBills = jest.fn();
  const authenticate: CanActivate = {
    canActivate(context: ExecutionContext) {
      const req = context.switchToHttp().getRequest<{
        user: { tenant_id: string; sub: string };
        organizationScope: { tenantWide: boolean; organizationIds: string[] };
      }>();
      req.user = { tenant_id: 'tenant-a', sub: 'person-a' };
      req.organizationScope = {
        tenantWide: true,
        organizationIds: [],
      };
      return true;
    },
  };

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const module = await Test.createTestingModule({
      controllers: [
        BoardingCateringController,
        BoardingHostelsController,
        BoardingMessController,
      ],
      providers: [
        BoardingCateringService,
        BoardingHostelsService,
        {
          provide: BoardingService,
          useValue: { createMessBill, updateMessBill, findMessBills },
        },
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: queryRaw,
            university_hostels: { findMany: hostels },
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authenticate)
      .overrideGuard(RolesGuard)
      // Deliberately authorize: even tenant-wide route authority cannot bypass
      // a missing lawful disclosure/product decision.
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    queryRaw.mockReset();
    hostels.mockReset();
    createMessBill.mockReset();
    updateMessBill.mockReset();
    findMessBills.mockReset();
  });

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it.each([
    [
      '/boarding/catering/dietary-requirements',
      'BOARDING_DIETARY_PROJECTION_NOT_AVAILABLE',
    ],
    [
      '/boarding/hostels?type=boys&status=active',
      'BOARDING_TERTIARY_ACCOMMODATION_NOT_AVAILABLE',
    ],
  ])(
    '%s refuses for both populated and empty stores, including retries',
    async (path, code) => {
      for (const populated of [true, false]) {
        queryRaw.mockResolvedValue(
          populated ? [{ type: 'private-detail', count: 1n }] : [],
        );
        hostels.mockResolvedValue(populated ? [{ id: 'hostel-a' }] : []);
        for (const attempt of [1, 2]) {
          const res = await request(app.getHttpServer()).get(path);
          expect(res.status).toBe(503);
          expect(res.body.error.code).toBe(code);
          expect(res.body.error.message).toContain('not available until');
          expect(res.body.error.client_transition).toBe('unavailable');
          expect(res.body.error.retryable).toBe(false);
          expect(res.body.data).toBeNull();
          expect(JSON.stringify(res.body)).not.toContain('private-detail');
          expect(queryRaw).not.toHaveBeenCalled();
          expect(hostels).not.toHaveBeenCalled();
          expect(attempt).toBeGreaterThan(0);
        }
      }
    },
  );

  it('does not close the unrelated meal-plan route', async () => {
    queryRaw.mockResolvedValue([]);
    const res = await request(app.getHttpServer()).get(
      '/boarding/catering/meal-plans',
    );
    expect(res.status).toBe(200);
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(hostels).not.toHaveBeenCalled();
  });

  it.each(['post', 'patch'] as const)(
    '%s cannot create or rewrite financial obligations from an unapproved hostel allocation',
    async (method) => {
      createMessBill.mockResolvedValue({ id: 'bill-a' });
      updateMessBill.mockResolvedValue({ id: 'bill-a' });
      const path =
        method === 'post'
          ? '/boarding/mess-bills'
          : '/boarding/mess-bills/20000000-0000-4000-8000-000000000001';
      const res = await request(app.getHttpServer())[method](path).send({
        hostel_allocation_id: '20000000-0000-4000-8000-000000000002',
        total_amount: 1,
      });
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe(
        'BOARDING_TERTIARY_ACCOMMODATION_NOT_AVAILABLE',
      );
      expect(res.body.data).toBeNull();
      expect(createMessBill).not.toHaveBeenCalled();
      expect(updateMessBill).not.toHaveBeenCalled();
    },
  );

  it('retains read access to already recorded mess bills without moving history', async () => {
    findMessBills.mockResolvedValue([]);
    const res = await request(app.getHttpServer()).get('/boarding/mess-bills');
    expect(res.status).toBe(200);
    expect(findMessBills).toHaveBeenCalledTimes(1);
    expect(createMessBill).not.toHaveBeenCalled();
    expect(updateMessBill).not.toHaveBeenCalled();
  });
});
