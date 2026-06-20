import { Test, TestingModule } from '@nestjs/testing';
import { PlatformBulkService } from './platform-bulk.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformBulkService', () => {
  let service: PlatformBulkService;
  let prisma: {
    user_roles: { findMany: jest.Mock };
    profiles: { findMany: jest.Mock };
    job_queue: { create: jest.Mock };
    tenants: {
      updateMany: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      user_roles: { findMany: jest.fn() },
      profiles: { findMany: jest.fn() },
      job_queue: { create: jest.fn().mockResolvedValue({ id: 'job-1' }) },
      tenants: {
        updateMany: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformBulkService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(PlatformBulkService);
  });

  describe('sendBulkEmail', () => {
    it('enqueues one send-bulk-email job per tenant with the resolved admins', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { tenant_id: 't1', user_id: 'u1' },
        { tenant_id: 't1', user_id: 'u2' },
        { tenant_id: 't2', user_id: 'u3' },
      ]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'u1', email: 'a@x.com', full_name: 'A' },
        { id: 'u2', email: 'b@x.com', full_name: 'B' },
        { id: 'u3', email: 'c@x.com', full_name: 'C' },
      ]);

      const res = await service.sendBulkEmail(
        ['t1', 't2'],
        'Subject',
        'Body',
        'actor-1',
      );

      expect(res).toEqual({ tenantsTargeted: 2, recipients: 3, queued: 2 });
      expect(prisma.job_queue.create).toHaveBeenCalledTimes(2);
      const firstPayload = prisma.job_queue.create.mock.calls[0][0].data;
      expect(firstPayload.queue).toBe('email');
      expect(firstPayload.name).toBe('send-bulk-email');
      expect(firstPayload.tenant_id).toBe('t1');
      expect(firstPayload.payload.recipients).toHaveLength(2);
      expect(firstPayload.payload.subject).toBe('Subject');
    });

    it('dedups duplicate emails and skips profiles without an email', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { tenant_id: 't1', user_id: 'u1' },
        { tenant_id: 't1', user_id: 'u2' },
      ]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'u1', email: 'same@x.com', full_name: 'A' },
        { id: 'u2', email: 'same@x.com', full_name: 'B' },
      ]);

      const res = await service.sendBulkEmail(['t1'], 'S', 'B', undefined);
      expect(res.recipients).toBe(1);
      expect(prisma.job_queue.create).toHaveBeenCalledTimes(1);
    });

    it('queues nothing when no tenant admins exist', async () => {
      prisma.user_roles.findMany.mockResolvedValue([]);
      const res = await service.sendBulkEmail(['t1'], 'S', 'B', 'actor');
      expect(res).toEqual({ tenantsTargeted: 1, recipients: 0, queued: 0 });
      expect(prisma.profiles.findMany).not.toHaveBeenCalled();
      expect(prisma.job_queue.create).not.toHaveBeenCalled();
    });
  });

  describe('upgradePlan', () => {
    it('updates subscription_tier for all selected tenants', async () => {
      prisma.tenants.updateMany.mockResolvedValue({ count: 3 });
      const res = await service.upgradePlan(['t1', 't2', 't3'], 'enterprise');
      expect(res).toEqual({ upgraded: 3 });
      expect(prisma.tenants.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['t1', 't2', 't3'] } },
        data: expect.objectContaining({ subscription_tier: 'enterprise' }),
      });
    });
  });

  describe('rolloutFeature', () => {
    it('merges the flag into each tenant features json without dropping others', async () => {
      prisma.tenants.findMany.mockResolvedValue([
        { id: 't1', features: { existing: true } },
        { id: 't2', features: null },
      ]);
      prisma.tenants.update.mockResolvedValue({});

      const res = await service.rolloutFeature(['t1', 't2'], 'newFlag', true);
      expect(res).toEqual({ affected: 2 });
      expect(prisma.tenants.update).toHaveBeenNthCalledWith(1, {
        where: { id: 't1' },
        data: expect.objectContaining({
          features: { existing: true, newFlag: true },
        }),
      });
      expect(prisma.tenants.update).toHaveBeenNthCalledWith(2, {
        where: { id: 't2' },
        data: expect.objectContaining({ features: { newFlag: true } }),
      });
    });
  });
});
