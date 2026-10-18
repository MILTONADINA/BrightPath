import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CommunicationDeliveryService } from './communication-delivery.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';
const MSG = 'msg-1';
const ACTOR = {
  userId: 'sender-a',
  organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
};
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
    communication_recipients: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      communications: {
        findFirst: jest.fn().mockResolvedValue({ id: MSG, type: 'email' }),
      },
      communication_recipients: {
        findFirst: jest.fn().mockResolvedValue(recipient()),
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
    prisma.communications.findFirst.mockResolvedValueOnce({
      id: MSG,
      type: 'sms',
    });
    const res = await service.getDeliveryStatus(TENANT, MSG, ACTOR);
    expect(res).toMatchObject({
      messageId: MSG,
      channel: 'sms',
      status: 'pending',
    });
  });

  it('returns a pending default when no recipient row exists', async () => {
    prisma.communication_recipients.findFirst.mockResolvedValueOnce(null);
    const res = await service.getDeliveryStatus(TENANT, MSG, ACTOR);
    expect(res).toMatchObject({
      id: null,
      messageId: MSG,
      channel: 'email',
      status: 'pending',
    });
  });

  it('does not expose delivery state for another senders communication', async () => {
    prisma.communications.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.getDeliveryStatus(TENANT, 'other-message', ACTOR),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.communication_recipients.findFirst).not.toHaveBeenCalled();
  });
});
