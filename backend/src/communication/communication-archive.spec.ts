import { Test } from '@nestjs/testing';
import { CommunicationExtendedMessagesService } from './communication-extended-messages.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { CommunicationPolicyService } from './communication-policy.service';

describe('CommunicationExtendedMessagesService.archiveMessage', () => {
  let svc: CommunicationExtendedMessagesService;
  const prisma = {
    message_recipients: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  beforeEach(async () => {
    const m = await Test.createTestingModule({
      providers: [
        CommunicationExtendedMessagesService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationService, useValue: {} },
        { provide: CommunicationBroadcastDispatchService, useValue: {} },
        {
          provide: CommunicationPolicyService,
          useValue: {
            assertCanBroadcast: jest.fn(),
            assertParentCanMessage: jest.fn(),
          },
        },
      ],
    }).compile();
    svc = m.get(CommunicationExtendedMessagesService);
  });
  afterEach(() => jest.clearAllMocks());

  it('stamps archived_at for the caller recipient row, tenant-scoped', async () => {
    const res = await svc.archiveMessage('t-1', 'u-1', 'm-1');
    expect(res).toEqual({ success: true, archived: 1 });
    expect(prisma.message_recipients.updateMany).toHaveBeenCalledWith({
      where: {
        message_id: 'm-1',
        recipient_id: 'u-1',
        tenant_id: 't-1',
        archived_at: null,
      },
      data: { archived_at: expect.any(Date) },
    });
  });
});
