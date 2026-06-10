import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationsInboxService } from './communications-inbox.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';
const commRow = (over: Record<string, unknown> = {}) => ({
  id: 'c-1',
  tenant_id: TENANT,
  subject: 'S',
  body: 'B',
  type: 'announcement',
  sender_id: 's-1',
  priority: null,
  status: 'sent',
  scheduled_at: null,
  sent_at: new Date('2026-06-05T10:00:00.000Z'),
  created_at: new Date('2026-06-05T09:00:00.000Z'),
  updated_at: new Date('2026-06-05T09:00:00.000Z'),
  ...over,
});

describe('CommunicationsInboxService', () => {
  let service: CommunicationsInboxService;
  let prisma: {
    communication_recipients: { findMany: jest.Mock };
    communications: { findMany: jest.Mock };
    profiles: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      communication_recipients: {
        findMany: jest.fn().mockResolvedValue([{ communication_id: 'c-1' }]),
      },
      communications: { findMany: jest.fn().mockResolvedValue([commRow()]) },
      profiles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 's-1', full_name: 'Office', avatar_url: null },
          ]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationsInboxService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationsInboxService);
  });

  afterEach(() => jest.clearAllMocks());

  it('unreadForParent scopes by recipient + read_at null and joins senders', async () => {
    const res = await service.unreadForParent(TENANT, 'p-1');
    expect(
      prisma.communication_recipients.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      recipient_id: 'p-1',
      read_at: null,
    });
    expect(res[0].sender_name).toBe('Office');
  });

  it('unreadForParent returns [] when the parent has no unread recipients', async () => {
    prisma.communication_recipients.findMany.mockResolvedValueOnce([]);
    expect(await service.unreadForParent(TENANT, 'p-1')).toEqual([]);
    expect(prisma.communications.findMany).not.toHaveBeenCalled();
  });

  it('studentAnnouncements returns sent announcements/broadcasts', async () => {
    const res = await service.studentAnnouncements(TENANT);
    const where = prisma.communications.findMany.mock.calls[0][0].where;
    expect(where.type.in).toEqual(['announcement', 'broadcast']);
    expect(where.status).toBe('sent');
    expect(res[0].id).toBe('c-1');
  });

  it('handles a null sender_id and an unknown sender id', async () => {
    prisma.communications.findMany.mockResolvedValueOnce([
      commRow({ id: 'c-2', sender_id: null }),
      commRow({ id: 'c-3', sender_id: 'unknown' }),
    ]);
    // sender profile lookup returns nothing → senders.get(...) is undefined
    prisma.profiles.findMany.mockResolvedValueOnce([]);
    const res = await service.studentAnnouncements(TENANT);
    expect(res).toHaveLength(2);
    // both resolve to a null sender → the helper's default "School" label
    expect(res[0].sender_name).toBe('School');
    expect(res[1].sender_name).toBe('School');
  });
});
