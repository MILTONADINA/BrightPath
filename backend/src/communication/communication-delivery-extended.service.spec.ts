import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CommunicationDeliveryExtendedService } from './communication-delivery-extended.service';
import { PrismaService } from '../prisma/prisma.service';

const ACTOR = {
  userId: 'sender-a',
  organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
};

describe('CommunicationDeliveryExtendedService', () => {
  let service: CommunicationDeliveryExtendedService;
  let prisma: {
    broadcast_logs: { findFirst: jest.Mock };
    communications: { findFirst: jest.Mock };
    communication_recipients: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      broadcast_logs: { findFirst: jest.fn() },
      communications: {
        findFirst: jest.fn().mockResolvedValue({ id: 'm-1', type: 'sms' }),
      },
      communication_recipients: {
        findMany: jest.fn().mockResolvedValue([]),
      },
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
      const res = await service.getBroadcast('t-1', 'b-1', ACTOR);
      expect(prisma.broadcast_logs.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'b-1',
          tenant_id: 't-1',
          organization_id: { in: ['school-a'] },
          initiated_by: 'sender-a',
        },
      });
      expect(res).toEqual({ id: 'b-1' });
    });

    it('404s when the broadcast is not in the tenant', async () => {
      prisma.broadcast_logs.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.getBroadcast('t-1', 'b-9', ACTOR),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('does not expose a same-school broadcast initiated by another sender', async () => {
      prisma.broadcast_logs.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.getBroadcast('t-1', 'other-broadcast', ACTOR),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.broadcast_logs.findFirst.mock.calls[0][0].where).toEqual({
        id: 'other-broadcast',
        tenant_id: 't-1',
        organization_id: { in: ['school-a'] },
        initiated_by: 'sender-a',
      });
    });
  });

  describe('listRecipients', () => {
    it('shapes rows and validates channel against the owning communication', async () => {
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
      const res = await service.listRecipients('t-1', 'm-1', ACTOR, 'sms');
      expect(prisma.communication_recipients.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't-1',
            communication_id: 'm-1',
          },
        }),
      );
      expect(res[0]).toMatchObject({
        id: 'r-1',
        recipient_id: 'u-1',
        status: 'sent',
        metadata: { channel: 'sms' },
      });
      expect(prisma.communications.findFirst.mock.calls[0][0]).toMatchObject({
        where: { id: 'm-1', tenant_id: 't-1', type: 'sms' },
        select: { id: true, type: true },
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
      const res = await service.listRecipients('t-1', 'm-2', ACTOR);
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
        metadata: { channel: 'sms' },
      });
    });

    it('does not query recipients when the requested channel is not the actual channel', async () => {
      prisma.communications.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.listRecipients('t-1', 'm-1', ACTOR, 'email'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.communication_recipients.findMany).not.toHaveBeenCalled();
    });
  });
});
