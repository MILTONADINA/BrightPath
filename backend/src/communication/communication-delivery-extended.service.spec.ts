import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CommunicationDeliveryExtendedService } from './communication-delivery-extended.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CommunicationDeliveryExtendedService', () => {
  let service: CommunicationDeliveryExtendedService;
  let prisma: {
    broadcast_logs: { findFirst: jest.Mock };
    communication_recipients: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    notifications: { updateMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      broadcast_logs: { findFirst: jest.fn() },
      communication_recipients: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      notifications: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationDeliveryExtendedService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationDeliveryExtendedService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getBroadcast', () => {
    it('returns a tenant-scoped broadcast', async () => {
      prisma.broadcast_logs.findFirst.mockResolvedValueOnce({ id: 'b-1' });
      const res = await service.getBroadcast('t-1', 'b-1');
      expect(prisma.broadcast_logs.findFirst).toHaveBeenCalledWith({
        where: { id: 'b-1', tenant_id: 't-1' },
      });
      expect(res).toEqual({ id: 'b-1' });
    });

    it('404s when the broadcast is not in the tenant', async () => {
      prisma.broadcast_logs.findFirst.mockResolvedValueOnce(null);
      await expect(service.getBroadcast('t-1', 'b-9')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('listRecipients', () => {
    it('shapes recipient rows and filters by channel', async () => {
      prisma.communication_recipients.findMany.mockResolvedValueOnce([
        {
          id: 'r-1',
          recipient_id: 'u-1',
          delivery_status: 'sent',
          recipient_type: 'sms',
          created_at: new Date('2026-06-05T10:00:00.000Z'),
          delivered_at: null,
          read_at: null,
        },
      ]);
      const res = await service.listRecipients('t-1', 'm-1', 'sms');
      expect(prisma.communication_recipients.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't-1',
            communication_id: 'm-1',
            recipient_type: 'sms',
          },
        }),
      );
      expect(res[0]).toMatchObject({
        id: 'r-1',
        recipient_id: 'u-1',
        status: 'sent',
      });
    });

    it('applies fallbacks for null fields and omits channel filter', async () => {
      prisma.communication_recipients.findMany.mockResolvedValueOnce([
        {
          id: 'r-2',
          recipient_id: null,
          delivery_status: null,
          recipient_type: null,
          created_at: null,
          delivered_at: new Date('2026-06-06T09:00:00.000Z'),
          read_at: new Date('2026-06-06T10:00:00.000Z'),
        },
      ]);
      const res = await service.listRecipients('t-1', 'm-2');
      expect(prisma.communication_recipients.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't-1', communication_id: 'm-2' },
        }),
      );
      expect(res[0]).toMatchObject({
        recipient_id: '',
        status: 'pending',
        sent_at: null,
        delivered_at: '2026-06-06T09:00:00.000Z',
        read_at: '2026-06-06T10:00:00.000Z',
        metadata: { channel: null },
      });
    });
  });

  describe('retry', () => {
    it('resets a tenant-owned delivery record to pending', async () => {
      prisma.communication_recipients.findFirst.mockResolvedValueOnce({
        id: 'r-1',
      });
      const res = await service.retry('t-1', 'r-1');
      expect(prisma.communication_recipients.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ delivery_status: 'pending' }),
        }),
      );
      expect(res).toEqual({ success: true });
    });

    it('404s retrying a record outside the tenant', async () => {
      prisma.communication_recipients.findFirst.mockResolvedValueOnce(null);
      await expect(service.retry('t-1', 'r-9')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('updateStatuses', () => {
    it('updates only tenant-scoped, non-deleted notifications', async () => {
      const res = await service.updateStatuses('t-1', ['n-1', 'n-2'], {
        status: 'sent',
      });
      expect(prisma.notifications.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: { in: ['n-1', 'n-2'] },
            tenant_id: 't-1',
            deleted_at: null,
          },
          data: expect.objectContaining({ status: 'sent' }),
        }),
      );
      expect(res).toEqual({ success: true, updated: 2 });
    });

    it('no-ops on an empty id list', async () => {
      const res = await service.updateStatuses('t-1', [], {});
      expect(prisma.notifications.updateMany).not.toHaveBeenCalled();
      expect(res).toEqual({ success: true, updated: 0 });
    });

    it('omits the status column when status is not a string', async () => {
      await service.updateStatuses('t-1', ['n-1'], { status: 5 });
      const arg = prisma.notifications.updateMany.mock.calls[0][0];
      expect(arg.data).not.toHaveProperty('status');
      expect(arg.data.metadata).toEqual({ status: 5 });
    });
  });
});
