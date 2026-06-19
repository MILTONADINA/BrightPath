import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { BillingUpgradeRequestsService } from './billing-upgrade-requests.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('BillingUpgradeRequestsService', () => {
  let service: BillingUpgradeRequestsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    plan_upgrade_requests: {
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      plan_upgrade_requests: {
        create: jest.fn().mockResolvedValue({ id: 'r-1' }),
        findFirst: jest.fn().mockResolvedValue({ id: 'r-1' }),
        update: jest.fn().mockResolvedValue({ id: 'r-1', status: 'approved' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingUpgradeRequestsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingUpgradeRequestsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('create forces tenant_id + requested_by from the JWT, never the body', async () => {
    await service.create(U, {
      reason: 'need seats',
      requested_template_id: undefined,
    });
    const data = prisma.plan_upgrade_requests.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe(T);
    expect(data.requested_by).toBe(U);
    expect(data.status).toBe('pending');
  });

  it('create carries explicit plan/template/reason values through', async () => {
    await service.create(U, {
      current_plan_id: 'plan-1',
      requested_template_id: 'tpl-1',
      reason: 'upgrade',
    });
    const data = prisma.plan_upgrade_requests.create.mock.calls[0][0].data;
    expect(data.current_plan_id).toBe('plan-1');
    expect(data.requested_template_id).toBe('tpl-1');
    expect(data.reason).toBe('upgrade');
  });

  it('create nulls plan/template/reason when omitted', async () => {
    await service.create(U, {});
    const data = prisma.plan_upgrade_requests.create.mock.calls[0][0].data;
    expect(data.current_plan_id).toBeNull();
    expect(data.requested_template_id).toBeNull();
    expect(data.reason).toBeNull();
  });

  it('create throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.create(U, {})).rejects.toThrow(ForbiddenException);
  });

  it('review approves a request scoped to the tenant', async () => {
    const res = await service.review(U, 'r-1', { action: 'approve' });
    expect(
      prisma.plan_upgrade_requests.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'r-1',
      tenant_id: T,
    });
    const data = prisma.plan_upgrade_requests.update.mock.calls[0][0].data;
    expect(data.status).toBe('approved');
    expect(data.reviewed_by).toBe(U);
    expect(res.status).toBe('approved');
  });

  it('review maps reject action to rejected status', async () => {
    await service.review(U, 'r-1', { action: 'reject' });
    expect(
      prisma.plan_upgrade_requests.update.mock.calls[0][0].data.status,
    ).toBe('rejected');
  });

  it('review 404s a request from another tenant', async () => {
    prisma.plan_upgrade_requests.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.review(U, 'r-x', { action: 'approve' }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.plan_upgrade_requests.update).not.toHaveBeenCalled();
  });
});
