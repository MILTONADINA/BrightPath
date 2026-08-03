import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CommunicationDeliveryService } from './communication-delivery.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';
const MSG = 'msg-1';
const recipient = (over: Record<string, unknown> = {}) => ({
  id: 'r-1',
  tenant_id: TENANT,
  communication_id: MSG,
  recipient_id: null,
  recipient_type: 'parent',
  delivery_status: 'pending',
  delivered_at: null,
  read_at: null,
  created_at: new Date('2026-06-05T10:00:00.000Z'),
  updated_at: new Date('2026-06-05T10:00:00.000Z'),
  ...over,
});

describe('CommunicationDeliveryService', () => {
  let service: CommunicationDeliveryService;
  let prisma: {
    communications: { findFirst: jest.Mock };
    communication_recipients: {
      findFirst: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
    broadcast_logs: { findFirst: jest.Mock; update: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      communications: {
        findFirst: jest.fn().mockResolvedValue({ id: MSG }),
      },
      communication_recipients: {
        findFirst: jest.fn().mockResolvedValue(recipient()),
        update: jest
          .fn()
          .mockResolvedValue(recipient({ delivery_status: 'delivered' })),
        create: jest
          .fn()
          .mockResolvedValue(recipient({ delivery_status: 'sent' })),
      },
      broadcast_logs: {
        findFirst: jest.fn().mockResolvedValue({ id: 'b-1' }),
        update: jest.fn().mockResolvedValue({ id: 'b-1' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationDeliveryService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationDeliveryService);
  });

  afterEach(() => jest.clearAllMocks());

  it('maps a recipient row to the DeliveryStatus shape', async () => {
    const res = await service.getDeliveryStatus(TENANT, MSG);
    expect(res).toMatchObject({
      messageId: MSG,
      channel: 'parent',
      status: 'pending',
    });
  });

  it('returns a pending default when no recipient row exists', async () => {
    prisma.communication_recipients.findFirst.mockResolvedValueOnce(null);
    const res = await service.getDeliveryStatus(TENANT, MSG);
    expect(res).toMatchObject({
      id: null,
      messageId: MSG,
      channel: 'email',
      status: 'pending',
    });
  });

  it('updates an existing recipient on track', async () => {
    prisma.communication_recipients.findFirst.mockResolvedValueOnce({
      id: 'r-1',
    });
    const res = await service.track(TENANT, {
      messageId: MSG,
      status: 'delivered',
      deliveredAt: '2026-06-05T11:00:00.000Z',
    });
    const data = prisma.communication_recipients.update.mock.calls[0][0].data;
    expect(data.delivery_status).toBe('delivered');
    expect(data.delivered_at).toBeInstanceOf(Date);
    expect(res.status).toBe('delivered');
  });

  it('creates a recipient on track when none exists', async () => {
    prisma.communication_recipients.findFirst.mockResolvedValueOnce(null);
    await service.track(TENANT, {
      messageId: MSG,
      channel: 'sms',
      status: 'sent',
    });
    const data = prisma.communication_recipients.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      communication_id: MSG,
      recipient_type: 'sms',
      delivery_status: 'sent',
    });
  });

  it('rejects a communication outside the tenant before recipient writes', async () => {
    prisma.communications.findFirst.mockResolvedValueOnce(null);
    prisma.communication_recipients.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.track(TENANT, { messageId: 'foreign-message', status: 'sent' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.communications.findFirst).toHaveBeenCalledWith({
      where: { id: 'foreign-message', tenant_id: TENANT },
      select: { id: true },
    });
    expect(prisma.communication_recipients.update).not.toHaveBeenCalled();
    expect(prisma.communication_recipients.create).not.toHaveBeenCalled();
  });

  it('patches broadcast counters when the row belongs to the tenant', async () => {
    const res = await service.patchBroadcast(TENANT, 'b-1', {
      sentCount: 10,
      deliveredCount: 8,
      failedCount: 2,
    });
    const data = prisma.broadcast_logs.update.mock.calls[0][0].data;
    expect(data).toMatchObject({
      sent_count: 10,
      delivered_count: 8,
      failed_count: 2,
    });
    expect(res).toEqual({ success: true });
  });

  it('patches only the provided counter (others untouched)', async () => {
    await service.patchBroadcast(TENANT, 'b-1', { sentCount: 4 });
    const data = prisma.broadcast_logs.update.mock.calls[0][0].data;
    expect(data.sent_count).toBe(4);
    expect('delivered_count' in data).toBe(false);
    expect('failed_count' in data).toBe(false);
  });

  it('track without timestamps creates a row with null dates', async () => {
    prisma.communication_recipients.findFirst.mockResolvedValueOnce(null);
    await service.track(TENANT, { messageId: MSG });
    const data = prisma.communication_recipients.create.mock.calls[0][0].data;
    expect(data.delivered_at).toBeNull();
    expect(data.read_at).toBeNull();
    expect(data.delivery_status).toBe('sent');
  });

  it('rejects a malformed deliveredAt with 400 before writing', async () => {
    await expect(
      service.track(TENANT, { messageId: MSG, deliveredAt: 'not-a-date' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.communication_recipients.update).not.toHaveBeenCalled();
    expect(prisma.communication_recipients.create).not.toHaveBeenCalled();
  });

  it('rejects a malformed readAt with 400 before writing', async () => {
    await expect(
      service.track(TENANT, { messageId: MSG, readAt: 'nope' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.communication_recipients.create).not.toHaveBeenCalled();
  });

  it('throws NotFound patching a broadcast outside the tenant', async () => {
    prisma.broadcast_logs.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.patchBroadcast(TENANT, 'x', { sentCount: 1 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
