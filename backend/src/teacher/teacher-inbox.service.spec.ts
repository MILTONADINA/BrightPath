import { Test, TestingModule } from '@nestjs/testing';
import { TeacherInboxService } from './teacher-inbox.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TeacherInboxService', () => {
  let service: TeacherInboxService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    message_recipients: { findMany: jest.fn() },
    messages: { findMany: jest.fn() },
  };

  const withTenant = (t: string | null) =>
    mockPrisma.profiles.findUnique.mockResolvedValue(
      t === null ? null : { tenant_id: t },
    );

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeacherInboxService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(TeacherInboxService);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  describe('messages', () => {
    it('returns [] with no tenant', async () => {
      withTenant(null);
      expect(await service.messages('u1')).toEqual([]);
      expect(mockPrisma.message_recipients.findMany).not.toHaveBeenCalled();
    });

    it('scopes to recipient + tenant + not-deleted and maps read_at', async () => {
      withTenant('t1');
      const sentAt = new Date('2026-02-02T08:00:00.000Z');
      const readAt = new Date('2026-02-02T09:00:00.000Z');
      mockPrisma.message_recipients.findMany.mockResolvedValue([
        {
          read_at: readAt,
          messages: {
            id: 'm1',
            sender_id: 'sender-1',
            subject: 'Hi',
            body: 'Body',
            sent_at: sentAt,
          },
        },
        {
          read_at: null,
          messages: {
            id: 'm2',
            sender_id: 'sender-2',
            subject: 'Yo',
            body: 'B2',
            sent_at: sentAt,
          },
        },
      ]);
      const r = await service.messages('u1', 10);
      expect(r).toEqual([
        {
          id: 'm1',
          sender_id: 'sender-1',
          recipient_id: 'u1',
          subject: 'Hi',
          body: 'Body',
          sent_at: sentAt.toISOString(),
          read_at: readAt.toISOString(),
        },
        {
          id: 'm2',
          sender_id: 'sender-2',
          recipient_id: 'u1',
          subject: 'Yo',
          body: 'B2',
          sent_at: sentAt.toISOString(),
          read_at: undefined,
        },
      ]);
      expect(mockPrisma.message_recipients.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { recipient_id: 'u1', tenant_id: 't1', deleted_at: null },
          take: 10,
        }),
      );
    });

    it('clamps a missing limit to the default of 20', async () => {
      withTenant('t1');
      mockPrisma.message_recipients.findMany.mockResolvedValue([]);
      await service.messages('u1');
      expect(mockPrisma.message_recipients.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 20 }),
      );
    });
  });

  describe('sentNotifications', () => {
    it('returns [] with no tenant', async () => {
      withTenant(null);
      expect(await service.sentNotifications('u1')).toEqual([]);
      expect(mockPrisma.message_recipients.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.messages.findMany).not.toHaveBeenCalled();
    });

    it('maps final recipients and derives delivery status from read receipt', async () => {
      withTenant('t1');
      const sentAt = new Date('2026-02-03T07:00:00.000Z');
      mockPrisma.message_recipients.findMany.mockResolvedValue([
        {
          id: 'r1',
          recipient_id: 'p1',
          read_at: new Date(),
          users: { first_name: 'Ada', last_name: 'Lovelace' },
          messages: { subject: 'Reminder', sent_at: sentAt },
        },
        {
          id: 'r2',
          recipient_id: 'p2',
          read_at: null,
          users: null,
          messages: { subject: 'Reminder', sent_at: sentAt },
        },
      ]);
      const r = await service.sentNotifications('u1');
      expect(r).toEqual([
        {
          id: 'r1',
          recipient_id: 'p1',
          recipient_name: 'Ada Lovelace',
          subject: 'Reminder',
          sent_at: sentAt.toISOString(),
          status: 'delivered',
        },
        {
          id: 'r2',
          recipient_id: 'p2',
          recipient_name: undefined,
          subject: 'Reminder',
          sent_at: sentAt.toISOString(),
          status: 'sent',
        },
      ]);
      expect(mockPrisma.message_recipients.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't1',
            deleted_at: null,
            messages: { sender_id: 'u1', tenant_id: 't1' },
          },
        }),
      );
    });

    it('INV-TRUTH-004 exhausts recipients beyond the former nested cap', async () => {
      withTenant('t1');
      const sentAt = new Date('2026-02-03T07:00:00.000Z');
      const recipientRows = Array.from({ length: 501 }, (_, index) => ({
        id: `r-${String(index).padStart(3, '0')}`,
        recipient_id: `p-${index}`,
        read_at: null,
        users: null,
        messages: { subject: 'Reminder', sent_at: sentAt },
      }));
      mockPrisma.message_recipients.findMany.mockImplementation(
        async (args: {
          cursor?: { id: string };
          skip?: number;
          take: number;
        }) => {
          const cursorIndex = args.cursor
            ? recipientRows.findIndex((row) => row.id === args.cursor?.id)
            : 0;
          const start = args.cursor ? cursorIndex + (args.skip ?? 0) : 0;
          return recipientRows.slice(start, start + args.take);
        },
      );
      mockPrisma.messages.findMany.mockImplementation(async (args: any) => [
        {
          subject: 'Reminder',
          sent_at: sentAt,
          message_recipients: recipientRows
            .slice(0, args.select.message_recipients.take)
            .map(({ messages: _messages, ...row }) => row),
        },
      ]);

      const result = await service.sentNotifications('u1');

      expect(result).toHaveLength(501);
      expect(result.map((row) => row.recipient_id)).toContain('p-500');
      expect(mockPrisma.message_recipients.findMany).toHaveBeenCalledTimes(2);
    });
  });
});
