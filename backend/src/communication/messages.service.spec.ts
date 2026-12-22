import { wireInput } from '../../test/wire-input';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { MessagesThreadService } from './messages-thread.service';
import { MessagesStatsService } from './messages-stats.service';
import { PrismaService } from '../prisma/prisma.service';

describe('Communication MessagesService', () => {
  let service: MessagesService;
  let statsService: MessagesStatsService;

  const mockPrismaService = {
    messages: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
    message_recipients: {
      findMany: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    // FR-001 hidden-counterpart lookups (active blocks, revoked relationships).
    comm_user_blocks: { findMany: jest.fn() },
    user_roles: { findMany: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn((fn) => fn(mockPrismaService)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesService,
        MessagesThreadService,
        MessagesStatsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<MessagesService>(MessagesService);
    statsService = module.get<MessagesStatsService>(MessagesStatsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ========== CREATE ==========

  describe('create', () => {
    it('should throw if sender has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(
        service.create(
          {
            subject: 'Hi',
            body: 'Hello',
            recipients: [],
            recipient_type: 'individual',
          } as any,
          'sender-1',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should create message with recipients in a transaction', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.profiles.findMany.mockResolvedValue([
        { id: 'user-2' },
        { id: 'user-3' },
      ]);
      mockPrismaService.messages.create.mockResolvedValue({
        id: 'msg-1',
        subject: 'Hello',
      });
      mockPrismaService.message_recipients.createMany.mockResolvedValue({
        count: 2,
      });

      const result = await service.create(
        {
          subject: 'Hello',
          body: 'World',
          recipients: ['user-2', 'user-3'],
          recipient_type: 'individual',
        } as any,
        'sender-1',
      );

      expect(result).toEqual({ id: 'msg-1', subject: 'Hello' });
      expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'sender-1' },
        select: { id: true, tenant_id: true },
      });
      expect(mockPrismaService.messages.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            sender_id: 'sender-1',
            subject: 'Hello',
            body: 'World',
          }),
        }),
      );
      // R41-01: recipients are tenant-scoped against the sender's tenant.
      expect(mockPrismaService.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ['user-2', 'user-3'] }, tenant_id: 'tenant-1' },
          select: { id: true },
        }),
      );
      // R41-01: every written row carries tenant_id stamped from the sender.
      expect(
        mockPrismaService.message_recipients.createMany,
      ).toHaveBeenCalledWith({
        data: [
          {
            tenant_id: 'tenant-1',
            message_id: 'msg-1',
            recipient_id: 'user-2',
          },
          {
            tenant_id: 'tenant-1',
            message_id: 'msg-1',
            recipient_id: 'user-3',
          },
        ],
      });
    });

    it('rejects the whole send when any recipient is missing or foreign-tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      // Only 'user-2' belongs to tenant-1; 'foreign-user' is a tenant-B id.
      mockPrismaService.profiles.findMany.mockResolvedValue([{ id: 'user-2' }]);
      mockPrismaService.messages.create.mockResolvedValue({ id: 'msg-9' });
      mockPrismaService.message_recipients.createMany.mockResolvedValue({
        count: 1,
      });

      await expect(
        service.create(
          {
            subject: 'Hi',
            body: 'Body',
            recipients: ['user-2', 'foreign-user'],
            recipient_type: 'individual',
          } as any,
          'sender-1',
        ),
      ).rejects.toThrow(NotFoundException);

      // The transaction must not silently report a partially delivered send.
      expect(
        mockPrismaService.message_recipients.createMany,
      ).not.toHaveBeenCalled();
    });

    it('rejects when none of the supplied recipients is in-tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      // None of the supplied ids belong to tenant-1.
      mockPrismaService.profiles.findMany.mockResolvedValue([]);
      mockPrismaService.messages.create.mockResolvedValue({ id: 'msg-10' });

      await expect(
        service.create(
          {
            subject: 'Hi',
            body: 'Body',
            recipients: ['foreign-a', 'foreign-b'],
            recipient_type: 'individual',
          } as any,
          'sender-1',
        ),
      ).rejects.toThrow(NotFoundException);

      // No tenant row to stamp -> no createMany call (and no NULL-tenant orphan).
      expect(
        mockPrismaService.message_recipients.createMany,
      ).not.toHaveBeenCalled();
    });

    it('should create message without recipients when list is empty', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.messages.create.mockResolvedValue({ id: 'msg-2' });

      await service.create(
        {
          subject: 'Hi',
          body: 'Yo',
          recipients: [],
          recipient_type: 'broadcast',
        } as any,
        'sender-1',
      );

      expect(
        mockPrismaService.message_recipients.createMany,
      ).not.toHaveBeenCalled();
    });

    it('should handle undefined recipients gracefully', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.messages.create.mockResolvedValue({ id: 'msg-3' });

      await service.create({ subject: 'Hi', body: 'Test' } as any, 'sender-1');

      expect(
        mockPrismaService.message_recipients.createMany,
      ).not.toHaveBeenCalled();
    });
  });

  // ========== FIND ALL ==========

  describe('findAll', () => {
    // FR-001 (BP-BLUEPRINT-0284-R03-AC-001): the list first resolves hidden
    // counterparts with a distinct sender lookup, so the page read is the
    // messages.findMany call without `distinct`.
    const pageArgs = () =>
      mockPrismaService.messages.findMany.mock.calls
        .map(([args]) => args)
        .find((args) => !args.distinct);

    beforeEach(() => {
      // No active block and no counterpart role rows: nothing is hidden.
      mockPrismaService.message_recipients.findMany.mockResolvedValue([]);
      mockPrismaService.comm_user_blocks.findMany.mockResolvedValue([]);
      mockPrismaService.user_roles.findMany.mockResolvedValue([]);
      mockPrismaService.$queryRaw.mockResolvedValue([]);
    });

    const listedMessage = {
      id: 'msg-1',
      tenant_id: 'tenant-1',
      sender_id: 'sender-1',
      subject: 'Hello',
      body: 'Body text',
      parent_message_id: null,
      sent_at: new Date('2026-07-31T08:00:00.000Z'),
      created_at: new Date('2026-07-31T08:00:00.000Z'),
      users: {
        id: 'sender-1',
        tenant_id: 'tenant-1',
        first_name: 'Ada',
        last_name: 'Lovelace',
        avatar_url: 'ada.png',
      },
      message_recipients: [
        {
          recipient_id: 'user-1',
          read_at: new Date('2026-07-31T09:00:00.000Z'),
          archived_at: null,
          users: {
            id: 'user-1',
            tenant_id: 'tenant-1',
            first_name: 'Grace',
            last_name: 'Hopper',
            avatar_url: null,
          },
        },
      ],
    };

    it.each([
      [
        'inbox',
        {
          tenant_id: 'tenant-1',
          message_recipients: {
            some: {
              recipient_id: 'user-1',
              deleted_at: null,
              archived_at: null,
            },
          },
        },
      ],
      [
        'sent',
        {
          tenant_id: 'tenant-1',
          sender_id: 'user-1',
          message_recipients: {
            some: {
              deleted_at: null,
              users: { tenant_id: 'tenant-1' },
            },
          },
        },
      ],
      [
        'archived',
        {
          tenant_id: 'tenant-1',
          message_recipients: {
            some: {
              recipient_id: 'user-1',
              deleted_at: null,
              archived_at: { not: null },
            },
          },
        },
      ],
    ])(
      'scopes the %s folder to the tenant and caller',
      async (folder, where) => {
        mockPrismaService.messages.findMany.mockResolvedValue([]);
        mockPrismaService.messages.count.mockResolvedValue(0);

        await service.findAll(
          'user-1',
          'tenant-1',
          1,
          25,
          folder as 'inbox' | 'sent' | 'archived',
        );

        const actualWhere = pageArgs().where;
        // The mailbox is the first conjunct; the hidden-counterpart filter is last.
        expect(actualWhere.AND[2]).toEqual({
          sender_id: { notIn: [] },
          message_recipients: {
            some: { deleted_at: null, recipient_id: { notIn: [] } },
          },
        });
        expect(actualWhere.AND[0]).toEqual(
          expect.objectContaining({
            ...where,
            message_recipients: {
              some: expect.objectContaining(where.message_recipients.some),
            },
          }),
        );
        expect(mockPrismaService.messages.findMany).toHaveBeenCalledWith(
          expect.objectContaining({ take: 25, where: actualWhere }),
        );
        expect(mockPrismaService.messages.count).toHaveBeenCalledWith({
          where: actualWhere,
        });
      },
    );

    it('maps the caller read/archive state and recipient identities explicitly', async () => {
      mockPrismaService.messages.findMany.mockResolvedValue([listedMessage]);
      mockPrismaService.messages.count.mockResolvedValue(1);

      const result = await service.findAll(
        'user-1',
        'tenant-1',
        1,
        25,
        'inbox',
      );

      expect(result.data[0]).toEqual(
        expect.objectContaining({
          id: 'msg-1',
          content: 'Body text',
          is_read: true,
          read_at: '2026-07-31T09:00:00.000Z',
          is_archived: false,
          status: 'read',
          sender: {
            id: 'sender-1',
            first_name: 'Ada',
            last_name: 'Lovelace',
            photo_url: 'ada.png',
          },
          recipient: {
            id: 'user-1',
            first_name: 'Grace',
            last_name: 'Hopper',
            read_at: '2026-07-31T09:00:00.000Z',
          },
          recipient_count: 1,
        }),
      );
    });

    it('applies a tenant-mailbox-scoped subject/body search to rows and count', async () => {
      mockPrismaService.messages.findMany.mockResolvedValue([]);
      mockPrismaService.messages.count.mockResolvedValue(0);

      await service.findAll(
        'user-1',
        'tenant-1',
        1,
        25,
        'inbox',
        '  attendance  ',
      );

      const where = pageArgs().where;
      expect(where.AND[0]).toEqual(
        expect.objectContaining({
          tenant_id: 'tenant-1',
          users: { tenant_id: 'tenant-1' },
          message_recipients: {
            some: {
              recipient_id: 'user-1',
              tenant_id: 'tenant-1',
              deleted_at: null,
              archived_at: null,
            },
          },
        }),
      );
      expect(where.AND[1]).toEqual({
        OR: [
          { subject: { contains: 'attendance', mode: 'insensitive' } },
          { body: { contains: 'attendance', mode: 'insensitive' } },
        ],
      });
      expect(mockPrismaService.messages.count).toHaveBeenCalledWith({ where });
    });

    it('fails closed when authenticated tenant or user context is absent', async () => {
      await expect(
        service.findAll('', 'tenant-1', 1, 25, 'inbox'),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.findAll('user-1', '', 1, 25, 'inbox'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.messages.findMany).not.toHaveBeenCalled();
    });

    it('should return paginated messages for a user', async () => {
      mockPrismaService.messages.findMany.mockResolvedValue([listedMessage]);
      mockPrismaService.messages.count.mockResolvedValue(1);

      const result = await service.findAll('user-1', 'tenant-1', 1, 25);

      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(25);
      expect(result.meta.hasMore).toBe(false);
    });

    it('should calculate hasMore correctly', async () => {
      mockPrismaService.messages.findMany.mockResolvedValue(
        new Array(25).fill(listedMessage),
      );
      mockPrismaService.messages.count.mockResolvedValue(50);

      const result = await service.findAll('user-1', 'tenant-1', 1, 25);

      expect(result.meta.hasMore).toBe(true);
    });

    it('should use default page and limit', async () => {
      mockPrismaService.messages.findMany.mockResolvedValue([]);
      mockPrismaService.messages.count.mockResolvedValue(0);

      const result = await service.findAll('user-1', 'tenant-1');

      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(25);
    });

    it('should calculate skip correctly for page 2', async () => {
      mockPrismaService.messages.findMany.mockResolvedValue([]);
      mockPrismaService.messages.count.mockResolvedValue(0);

      await service.findAll('user-1', 'tenant-1', 3, 10);

      expect(mockPrismaService.messages.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 20, take: 10 }),
      );
    });

    it('includes only tenant-bound delivery rows and excludes foreign-user recipients', async () => {
      mockPrismaService.messages.findMany.mockResolvedValue([]);
      mockPrismaService.messages.count.mockResolvedValue(0);

      await service.findAll('user-1', 'tenant-1');

      expect(mockPrismaService.messages.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            message_recipients: expect.objectContaining({
              where: expect.objectContaining({
                recipient_id: 'user-1',
                deleted_at: null,
                users: { tenant_id: 'tenant-1' },
              }),
            }),
          }),
        }),
      );
      const recipientWhere = pageArgs().include.message_recipients.where;
      expect(recipientWhere.tenant_id).toBe('tenant-1');
    });

    it('does NOT expose co-recipient email in the embedded To-list (BCC-style PII leak)', async () => {
      mockPrismaService.messages.findMany.mockResolvedValue([]);
      mockPrismaService.messages.count.mockResolvedValue(0);

      await service.findAll('user-1', 'tenant-1');

      const arg = pageArgs();
      const recipientSelect =
        arg.include.message_recipients.include.users.select;
      expect(recipientSelect.email).toBeUndefined();
    });
  });

  // ========== FIND ONE ==========

  describe('findOne', () => {
    it('should return a single message with details', async () => {
      const message = {
        id: 'msg-1',
        subject: 'Hello',
        sender_id: 'user-1',
        users: { first_name: 'John', last_name: 'Doe', email: 'john@e.com' },
        message_recipients: [],
      };
      mockPrismaService.messages.findFirst.mockResolvedValue(message);

      const result = await service.findOne('msg-1', 'user-1', 'tenant-1');
      expect(result).toEqual(message);
    });

    it('allows a recipient to read the message', async () => {
      const callerDelivery = {
        recipient_id: 'user-2',
        tenant_id: null,
        users: { first_name: 'Caller', last_name: 'Parent' },
      };
      mockPrismaService.messages.findFirst.mockResolvedValue({
        id: 'msg-1',
        sender_id: 'someone-else',
        message_recipients: [
          callerDelivery,
          {
            recipient_id: 'other-parent',
            tenant_id: 'tenant-1',
            users: { first_name: 'Other', last_name: 'Parent' },
          },
        ],
      });

      const result = await service.findOne('msg-1', 'user-2', 'tenant-1');

      expect(result.message_recipients).toEqual([callerDelivery]);
    });

    it('keeps the complete recipient list visible to the sender', async () => {
      const deliveries = [
        { recipient_id: 'user-2' },
        { recipient_id: 'other-parent' },
      ];
      mockPrismaService.messages.findFirst.mockResolvedValue({
        id: 'msg-1',
        sender_id: 'sender-1',
        message_recipients: deliveries,
      });

      const result = await service.findOne('msg-1', 'sender-1', 'tenant-1');

      expect(result.message_recipients).toEqual(deliveries);
    });

    it('rejects a non-participant with 404 (SEC-1 IDOR guard, no existence oracle)', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue({
        id: 'msg-1',
        sender_id: 'someone-else',
        message_recipients: [{ recipient_id: 'another-user' }],
      });
      await expect(
        service.findOne('msg-1', 'snooper', 'tenant-1'),
      ).rejects.toThrow('Message with ID msg-1 not found');
    });

    it('should throw NotFoundException when message not found', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('bad-id', 'user-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========== MARK AS READ ==========

  describe('markAsRead', () => {
    it('should mark a message as read for a recipient', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue({ id: 'msg-1' });
      mockPrismaService.message_recipients.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.markAsRead('msg-1', 'user-1', 'tenant-1');
      expect(result.success).toBe(true);
      expect(result.alreadyRead).toBe(false);
    });

    it('should indicate already read when count is 0', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue({ id: 'msg-1' });
      mockPrismaService.message_recipients.updateMany.mockResolvedValue({
        count: 0,
      });

      const result = await service.markAsRead('msg-1', 'user-1', 'tenant-1');
      expect(result.alreadyRead).toBe(true);
    });

    it('should throw NotFoundException when message not found', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue(null);

      await expect(
        service.markAsRead('bad-id', 'user-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========== DELETE ==========

  describe('delete', () => {
    it('should soft-delete for all recipients when sender deletes', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue({
        id: 'msg-1',
        sender_id: 'user-1',
      });
      mockPrismaService.message_recipients.updateMany.mockResolvedValue({
        count: 3,
      });

      const result = await service.delete('msg-1', 'user-1', 'tenant-1');
      expect(result.success).toBe(true);
      expect(result.deletedFor).toBe('all');
    });

    it('should soft-delete only for the recipient when non-sender deletes', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue({
        id: 'msg-1',
        sender_id: 'other-user',
      });
      mockPrismaService.message_recipients.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.delete('msg-1', 'user-1', 'tenant-1');
      expect(result.success).toBe(true);
      expect(result.deletedFor).toBe('self');
    });

    it('should throw NotFoundException when message not found', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue(null);

      await expect(
        service.delete('bad-id', 'user-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when recipient record not found or already deleted', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue({
        id: 'msg-1',
        sender_id: 'other-user',
      });
      mockPrismaService.message_recipients.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.delete('msg-1', 'user-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========== GET THREAD ==========

  describe('getThread', () => {
    it('should return root message and replies', async () => {
      const root = {
        id: 'msg-1',
        subject: 'Original',
        users: {},
        message_recipients: [],
      };
      const replies = [
        {
          id: 'msg-2',
          parent_message_id: 'msg-1',
          users: {},
          message_recipients: [],
        },
      ];

      mockPrismaService.messages.findFirst.mockResolvedValue(root);
      mockPrismaService.messages.findMany.mockResolvedValue(replies);
      mockPrismaService.messages.count.mockResolvedValue(1);

      const result = await service.getThread('msg-1', 'user-1', 'tenant-1');
      expect(result.root).toEqual(root);
      expect(result.replies).toHaveLength(1);
      expect(result.totalReplies).toBe(1);
    });

    it('totalReplies counts the whole caller-visible thread, not the capped display page', async () => {
      // Display page is capped at take:100; the thread has 250 replies.
      const cappedPage = Array.from({ length: 100 }, (_, i) => ({
        id: `reply-${i}`,
        parent_message_id: 'msg-1',
        users: {},
        message_recipients: [],
      }));

      mockPrismaService.messages.findFirst.mockResolvedValue({
        id: 'msg-1',
        sender_id: 'user-1',
        message_recipients: [],
      });
      mockPrismaService.messages.findMany.mockResolvedValue(cappedPage);
      mockPrismaService.messages.count.mockResolvedValue(250);

      const result = await service.getThread('msg-1', 'user-1', 'tenant-1');

      // totalReplies is the full DB count, NOT the length of the capped page.
      expect(result.totalReplies).toBe(250);
      expect(result.replies).toHaveLength(100);

      // count runs over the same filter as the findMany, with no row cap.
      const findManyArg = mockPrismaService.messages.findMany.mock.calls[0][0];
      const countArg = mockPrismaService.messages.count.mock.calls[0][0];
      expect(findManyArg.take).toBe(100);
      expect(countArg).toEqual({ where: findManyArg.where });
      expect(countArg.take).toBeUndefined();
      expect(countArg.where).toEqual({
        parent_message_id: 'msg-1',
        tenant_id: 'tenant-1',
        users: { tenant_id: 'tenant-1' },
        OR: [
          { sender_id: 'user-1' },
          {
            message_recipients: {
              some: {
                recipient_id: 'user-1',
                tenant_id: 'tenant-1',
                deleted_at: null,
              },
            },
          },
        ],
      });
    });

    it('returns only the caller delivery row to a tenant-bound recipient', async () => {
      const callerDelivery = {
        recipient_id: 'user-1',
        tenant_id: null,
        users: { first_name: 'Caller', last_name: 'Parent' },
      };
      const coRecipient = {
        recipient_id: 'other-parent',
        tenant_id: 'tenant-1',
        users: { first_name: 'Other', last_name: 'Parent' },
      };
      mockPrismaService.messages.findFirst.mockResolvedValue({
        id: 'msg-1',
        sender_id: 'teacher-1',
        message_recipients: [callerDelivery, coRecipient],
      });
      mockPrismaService.messages.findMany.mockResolvedValue([
        {
          id: 'msg-2',
          sender_id: 'teacher-1',
          message_recipients: [callerDelivery, coRecipient],
        },
      ]);
      mockPrismaService.messages.count.mockResolvedValue(1);

      const result = await service.getThread('msg-1', 'user-1', 'tenant-1');

      expect(result.root.message_recipients).toEqual([callerDelivery]);
      expect(result.replies[0].message_recipients).toEqual([callerDelivery]);
      const rootWhere =
        mockPrismaService.messages.findFirst.mock.calls[0][0].where;
      expect(rootWhere.OR[1].message_recipients.some).toEqual({
        recipient_id: 'user-1',
        tenant_id: 'tenant-1',
        deleted_at: null,
      });
    });

    it('should throw NotFoundException when root message not found', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue(null);

      await expect(
        service.getThread('bad-id', 'user-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should return empty replies array when no replies exist', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue({
        id: 'msg-1',
        sender_id: 'user-1',
        message_recipients: [],
      });
      mockPrismaService.messages.findMany.mockResolvedValue([]);
      mockPrismaService.messages.count.mockResolvedValue(0);

      const result = await service.getThread('msg-1', 'user-1', 'tenant-1');
      expect(result.replies).toHaveLength(0);
      expect(result.totalReplies).toBe(0);
    });

    it('does NOT expose co-recipient email on root or replies (BCC-style PII leak)', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue({
        id: 'msg-1',
        sender_id: 'user-1',
        message_recipients: [],
      });
      mockPrismaService.messages.findMany.mockResolvedValue([]);

      await service.getThread('msg-1', 'user-1', 'tenant-1');

      const rootArg = mockPrismaService.messages.findFirst.mock.calls[0][0];
      const rootRecipientSelect =
        rootArg.include.message_recipients.include.users.select;
      expect(rootRecipientSelect).toEqual({
        first_name: true,
        last_name: true,
      });
      expect(rootRecipientSelect.email).toBeUndefined();
      // sender's own address stays exposed — not a co-recipient leak
      expect(rootArg.include.users.select.email).toBe(true);

      const repliesArg = mockPrismaService.messages.findMany.mock.calls[0][0];
      const replyRecipientSelect =
        repliesArg.include.message_recipients.include.users.select;
      expect(replyRecipientSelect).toEqual({
        first_name: true,
        last_name: true,
      });
      expect(replyRecipientSelect.email).toBeUndefined();
      expect(repliesArg.include.users.select.email).toBe(true);
    });
  });

  // ========== GET STATS ==========

  describe('getStats', () => {
    it('delegates to MessagesStatsService and returns its mailbox counters', async () => {
      mockPrismaService.messages.count.mockResolvedValue(7);
      mockPrismaService.message_recipients.count
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(2);
      const delegate = jest.spyOn(statsService, 'getStats');

      await expect(service.getStats('caller-17', 'tenant-42')).resolves.toEqual(
        {
          sent: 7,
          received: 4,
          unread: 2,
          total: 11,
        },
      );
      expect(delegate).toHaveBeenCalledWith('caller-17', 'tenant-42');
    });

    it('threads the caller and tenant through every delegated count query', async () => {
      mockPrismaService.messages.count.mockResolvedValue(3);
      mockPrismaService.message_recipients.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(1);

      await service.getStats('caller-23', 'tenant-84');

      // Prisma bypasses RLS: losing either value here makes the dashboard show
      // another tenant's mailbox totals to the signed-in user.
      expect(mockPrismaService.messages.count).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-84', sender_id: 'caller-23' },
      });
      expect(
        mockPrismaService.message_recipients.count,
      ).toHaveBeenNthCalledWith(1, {
        where: {
          recipient_id: 'caller-23',
          deleted_at: null,
          messages: { tenant_id: 'tenant-84' },
          users: { tenant_id: 'tenant-84' },
        },
      });
      expect(
        mockPrismaService.message_recipients.count,
      ).toHaveBeenNthCalledWith(2, {
        where: {
          recipient_id: 'caller-23',
          deleted_at: null,
          read_at: null,
          messages: { tenant_id: 'tenant-84' },
          users: { tenant_id: 'tenant-84' },
        },
      });
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('create — an empty senderId with no matching profile is refused before any message write', async () => {
    mockPrismaService.profiles.findUnique.mockResolvedValueOnce(null);
    const error = await service
      .create(
        { recipients: [], subject: 'S', body: 'B', tenant_id: '' } as any,
        '',
      )
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({ message: 'Sender has no tenant assigned' });
    expect(mockPrismaService.messages.create).not.toHaveBeenCalled();
    expect(
      mockPrismaService.message_recipients.createMany,
    ).not.toHaveBeenCalled();
  });

  it('create stamps the sender profile tenant, never the client tenant_id, and writes no recipient rows for null recipients', async () => {
    // Own fixtures: clearAllMocks keeps earlier tests' implementations, so the
    // test must not depend on which tests ran before it (-t isolation).
    mockPrismaService.profiles.findUnique.mockResolvedValue({
      id: 'u1',
      tenant_id: 'tenant-1',
    });
    mockPrismaService.messages.create.mockResolvedValue({ id: 'msg-3' });
    const result = await service.create(
      wireInput({ recipients: null, subject: 'S', body: 'B', tenant_id: 't1' }),
      'u1',
    );
    expect(result).toEqual({ id: 'msg-3' });
    expect(mockPrismaService.messages.create.mock.calls).toEqual([
      [
        {
          data: {
            tenant_id: 'tenant-1',
            sender_id: 'u1',
            subject: 'S',
            body: 'B',
            sent_at: expect.any(Date),
          },
        },
      ],
    ]);
    expect(mockPrismaService.profiles.findUnique.mock.calls).toEqual([
      [{ where: { id: 'u1' }, select: { id: true, tenant_id: true } }],
    ]);
    expect(
      mockPrismaService.message_recipients.createMany,
    ).not.toHaveBeenCalled();
  });

  it('findAll without user and tenant context is refused before any query', async () => {
    const error = await Promise.resolve()
      .then(() => service.findAll('', '', 1, 25))
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({
      message: 'User and tenant context are required',
    });
    expect(mockPrismaService.messages.findMany).not.toHaveBeenCalled();
  });

  it('findAll page 2 limit 10 reads only messages the caller received in the tenant', async () => {
    const result = await service.findAll('u1', 't1', 2, 10);
    expect(result).toEqual({
      data: [],
      meta: { total: 3, page: 2, limit: 10, hasMore: false },
    });
    expect(mockPrismaService.messages.findMany.mock.calls).toEqual([
      [
        {
          where: {
            tenant_id: 't1',
            AND: [{}],
            message_recipients: {
              some: { recipient_id: 'u1', deleted_at: null },
            },
          },
          select: { sender_id: true },
          distinct: ['sender_id'],
          take: 1001,
        },
      ],
      [
        {
          where: {
            AND: [
              {
                tenant_id: 't1',
                users: { tenant_id: 't1' },
                message_recipients: {
                  some: {
                    recipient_id: 'u1',
                    tenant_id: 't1',
                    deleted_at: null,
                    archived_at: null,
                  },
                },
              },
              {},
              {
                sender_id: { notIn: [] },
                message_recipients: {
                  some: { deleted_at: null, recipient_id: { notIn: [] } },
                },
              },
            ],
          },
          skip: 10,
          take: 10,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          include: {
            users: {
              select: {
                id: true,
                tenant_id: true,
                first_name: true,
                last_name: true,
                avatar_url: true,
              },
            },
            message_recipients: {
              where: {
                tenant_id: 't1',
                deleted_at: null,
                recipient_id: 'u1',
                users: { tenant_id: 't1' },
                archived_at: null,
              },
              include: {
                users: {
                  select: {
                    id: true,
                    tenant_id: true,
                    first_name: true,
                    last_name: true,
                    avatar_url: true,
                  },
                },
              },
            },
          },
        },
      ],
    ]);
    expect(mockPrismaService.messages.count.mock.calls).toEqual([
      [
        {
          where: {
            AND: [
              {
                tenant_id: 't1',
                users: { tenant_id: 't1' },
                message_recipients: {
                  some: {
                    recipient_id: 'u1',
                    tenant_id: 't1',
                    deleted_at: null,
                    archived_at: null,
                  },
                },
              },
              {},
              {
                sender_id: { notIn: [] },
                message_recipients: {
                  some: { deleted_at: null, recipient_id: { notIn: [] } },
                },
              },
            ],
          },
        },
      ],
    ]);
    expect(mockPrismaService.message_recipients.findMany.mock.calls).toEqual([
      [
        {
          where: {
            tenant_id: 't1',
            deleted_at: null,
            messages: { tenant_id: 't1', sender_id: 'u1', AND: [{}] },
          },
          select: { recipient_id: true },
          distinct: ['recipient_id'],
          take: 1001,
        },
      ],
    ]);
    expect(mockPrismaService.comm_user_blocks.findMany.mock.calls).toEqual([
      [
        {
          where: {
            tenant_id: 't1',
            state: 'active',
            OR: [{ blocker_id: 'u1' }, { blockee_id: 'u1' }],
          },
          select: { blocker_id: true, blockee_id: true },
          take: 1001,
        },
      ],
    ]);
  });
});
