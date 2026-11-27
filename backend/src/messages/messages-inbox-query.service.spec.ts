import { Test, TestingModule } from '@nestjs/testing';
import { MessagesInboxQueryService } from './messages-inbox-query.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MessagesInboxQueryService', () => {
  let service: MessagesInboxQueryService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    message_recipients: { count: jest.Mock; findMany: jest.Mock };
    comm_user_blocks: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
    messages: { findMany: jest.Mock; findFirst: jest.Mock };
    user_roles: { findMany: jest.Mock };
  };

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
  const noTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      // FR-001: the hidden-counterpart lookups read senders/recipients first;
      // with no rows there is no counterpart to hide.
      message_recipients: {
        count: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      messages: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
      },
      // FR-028 search re-check: no relationship-bound roles by default.
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      // FR-001 hidden counterparts: no active block in either direction.
      comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesInboxQueryService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MessagesInboxQueryService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('unreadCount', () => {
    it('returns zero and skips the count when the caller has no tenant', async () => {
      noTenant();
      const res = await service.unreadCount('u-1');
      expect(res).toEqual({ count: 0 });
      expect(prisma.message_recipients.count).not.toHaveBeenCalled();
    });

    it('counts unread, non-deleted rows scoped to tenant + recipient', async () => {
      withTenant();
      prisma.message_recipients.count.mockResolvedValue(3);
      const res = await service.unreadCount('u-1');
      expect(res).toEqual({ count: 3 });
      expect(prisma.message_recipients.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 't-1',
          recipient_id: 'u-1',
          read_at: null,
          deleted_at: null,
          // FR-001: hidden counterparts are excluded (none here).
          messages: { sender_id: { notIn: [] } },
        },
      });
    });
  });

  describe('search', () => {
    it('returns [] for a blank term without hitting the DB', async () => {
      const res = await service.search('u-1', '   ');
      expect(res).toEqual([]);
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('returns [] for an undefined term', async () => {
      expect(await service.search('u-1')).toEqual([]);
    });

    it('returns [] when the caller has no tenant', async () => {
      noTenant();
      expect(await service.search('u-1', 'trip')).toEqual([]);
      expect(prisma.messages.findMany).not.toHaveBeenCalled();
    });

    it('maps a sender-view message (read=true, recipient from first row)', async () => {
      withTenant();
      prisma.messages.findMany.mockResolvedValue([
        {
          id: 'm-1',
          tenant_id: 't-1',
          sender_id: 'u-1',
          subject: 'Trip',
          body: 'Field trip details',
          parent_message_id: null,
          created_at: new Date('2026-01-01T00:00:00Z'),
          users: {
            id: 'u-1',
            first_name: 'Ann',
            last_name: 'Sender',
            avatar_url: null,
          },
          message_recipients: [
            {
              recipient_id: 'r-1',
              read_at: null,
              archived_at: null,
              users: {
                id: 'r-1',
                first_name: 'Bob',
                last_name: 'Recv',
                avatar_url: 'http://img',
              },
            },
          ],
        },
      ]);
      const [msg] = await service.search('u-1', 'trip');
      expect(msg).toMatchObject({
        id: 'm-1',
        content: 'Field trip details',
        recipient_id: 'r-1',
        is_read: true,
        is_archived: false,
        recipient: {
          id: 'r-1',
          first_name: 'Bob',
          last_name: 'Recv',
          photo_url: 'http://img',
        },
      });
      expect(msg.sender).toEqual({
        id: 'u-1',
        first_name: 'Ann',
        last_name: 'Sender',
      });
      expect(msg.read_at).toBeUndefined();
      expect(msg.parent_message_id).toBeUndefined();
    });

    it('maps a recipient-view message (read_at + archived + parent, null users omitted)', async () => {
      withTenant();
      prisma.messages.findMany.mockResolvedValue([
        {
          id: 'm-2',
          tenant_id: 't-1',
          sender_id: 'other',
          subject: 'Re: Trip',
          body: 'ok',
          parent_message_id: 'm-1',
          created_at: new Date('2026-01-02T00:00:00Z'),
          users: null,
          message_recipients: [
            {
              recipient_id: 'u-2',
              read_at: new Date('2026-01-03T00:00:00Z'),
              archived_at: new Date('2026-01-04T00:00:00Z'),
              users: null,
            },
          ],
        },
      ]);
      const [msg] = await service.search('u-2', 'trip');
      expect(msg.is_read).toBe(true);
      expect(msg.is_archived).toBe(true);
      expect(msg.read_at).toBe('2026-01-03T00:00:00.000Z');
      expect(msg.parent_message_id).toBe('m-1');
      expect(msg.recipient_id).toBe('u-2');
      expect(msg.sender).toBeUndefined();
      expect(msg.recipient).toBeUndefined();
    });
  });

  describe('deliveryStatus', () => {
    it('returns [] when the caller has no tenant', async () => {
      noTenant();
      expect(await service.deliveryStatus('u-1', 'm-1')).toEqual([]);
      expect(prisma.messages.findFirst).not.toHaveBeenCalled();
    });

    it('returns [] when the caller is not the sender / message missing', async () => {
      withTenant();
      prisma.messages.findFirst.mockResolvedValue(null);
      expect(await service.deliveryStatus('u-1', 'm-1')).toEqual([]);
      expect(prisma.message_recipients.findMany).not.toHaveBeenCalled();
    });

    it('maps read vs sent and falls back to created_at for sent_at (FR-014 BP-COMMS-READ-ACK-AC-001: read is not delivery)', async () => {
      withTenant();
      prisma.messages.findFirst.mockResolvedValue({
        id: 'm-1',
        sent_at: null,
        created_at: new Date('2026-02-01T00:00:00Z'),
      });
      prisma.message_recipients.findMany.mockResolvedValue([
        {
          id: 'mr-1',
          recipient_id: 'r-1',
          read_at: new Date('2026-02-02T00:00:00Z'),
        },
        { id: 'mr-2', recipient_id: 'r-2', read_at: null },
      ]);
      const res = await service.deliveryStatus('u-1', 'm-1');
      expect(res).toEqual([
        {
          id: 'mr-1',
          message_id: 'm-1',
          recipient_id: 'r-1',
          channel_type: 'in_app',
          status: 'read',
          sent_at: '2026-02-01T00:00:00.000Z',
          delivered_at: null,
          read_at: '2026-02-02T00:00:00.000Z',
          error_message: null,
        },
        {
          id: 'mr-2',
          message_id: 'm-1',
          recipient_id: 'r-2',
          channel_type: 'in_app',
          status: 'sent',
          sent_at: '2026-02-01T00:00:00.000Z',
          delivered_at: null,
          read_at: null,
          error_message: null,
        },
      ]);
    });

    it('uses sent_at when present', async () => {
      withTenant();
      prisma.messages.findFirst.mockResolvedValue({
        id: 'm-1',
        sent_at: new Date('2026-03-01T00:00:00Z'),
        created_at: new Date('2026-02-01T00:00:00Z'),
      });
      prisma.message_recipients.findMany.mockResolvedValue([
        { id: 'mr-1', recipient_id: 'r-1', read_at: null },
      ]);
      const [row] = await service.deliveryStatus('u-1', 'm-1');
      expect(row.sent_at).toBe('2026-03-01T00:00:00.000Z');
    });
  });
});
