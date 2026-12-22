import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationService } from './communication.service';
import { MessagesService } from './messages.service';
import { AnnouncementsService } from './announcements.service';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { BROADCAST_ADMIN_CAPABILITY_ROLES } from './communication-broadcast-scope.helper';

describe('CommunicationService', () => {
  let service: CommunicationService;

  const mockBroadcastDispatch = {
    dispatch: jest
      .fn()
      .mockResolvedValue({ id: 'b-1', status: 'sent', recipientCount: 3 }),
  };

  const mockMessagesService = {
    findAll: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
    markAsRead: jest.fn(),
  };

  const mockAnnouncementsService = {
    findAll: jest.fn(),
    create: jest.fn(),
  };

  const mockNotificationService = {
    send: jest.fn(),
    sendEmail: jest.fn(),
    sendSms: jest.fn(),
  };

  const mockPrismaService = {
    user_roles: {
      findMany: jest.fn(),
    },
    broadcast_logs: {
      findMany: jest.fn(),
    },
    messages: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    announcements: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationService,
        {
          provide: MessagesService,
          useValue: mockMessagesService,
        },
        {
          provide: AnnouncementsService,
          useValue: mockAnnouncementsService,
        },
        {
          provide: NotificationService,
          useValue: mockNotificationService,
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: CommunicationBroadcastDispatchService,
          useValue: mockBroadcastDispatch,
        },
      ],
    }).compile();

    service = module.get<CommunicationService>(CommunicationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('createAnnouncement — branch edge cases', async () => {
    await expect(
      Reflect.apply(service.createAnnouncement, service, []),
    ).rejects.toThrow(TypeError);
    expect(mockAnnouncementsService.create).not.toHaveBeenCalled();
  });

  describe('branch coverage — fallback arms', () => {
    it('update with empty body (L77 && arm)', async () => {
      const messages = {
        findFirst: jest.fn().mockResolvedValue({ id: 'a1' }),
        update: jest.fn().mockResolvedValue({ id: 'a1', body: 'Unchanged' }),
      };
      Object.assign(mockPrismaService, { messages });

      await expect(
        service.updateMessage('a1', { body: '' }, 'tenant-1', 'u1'),
      ).resolves.toEqual({ id: 'a1', body: 'Unchanged' });
      expect(messages.findFirst).toHaveBeenCalledWith({
        where: { id: 'a1', tenant_id: 'tenant-1', sender_id: 'u1' },
      });
      expect(messages.update).toHaveBeenCalledWith({
        where: { id: 'a1', tenant_id: 'tenant-1', sender_id: 'u1' },
        data: {},
      });
    });
  });

  describe('getMessages', () => {
    it('should return messages for a user', async () => {
      const mockMessages = [
        { id: '1', subject: 'Message 1' },
        { id: '2', subject: 'Message 2' },
      ];
      mockMessagesService.findAll.mockResolvedValue(mockMessages);

      const result = await service.getMessages('tenant-1', 'user-1');

      expect(result).toHaveLength(2);
      expect(mockMessagesService.findAll).toHaveBeenCalled();
    });

    it('should pass pagination parameters', async () => {
      mockMessagesService.findAll.mockResolvedValue([]);

      await service.getMessages('tenant-1', 'user-1', {
        folder: 'sent',
        page: 2,
        limit: 10,
        search: 'attendance',
      });

      expect(mockMessagesService.findAll).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        2,
        10,
        'sent',
        'attendance',
      );
    });
  });

  // =========================================================================
  // sendMessage
  // =========================================================================
  describe('sendMessage', () => {
    it('should delegate to messagesService.create', async () => {
      const created = { id: 'msg-1', subject: 'Hello' };
      mockMessagesService.create.mockResolvedValue(created);

      const result = await service.sendMessage({
        tenant_id: 'tenant-1',
        sender_id: 'user-1',
        subject: 'Hello',
        body: 'World',
        recipients: ['user-2'],
        recipient_type: 'individual',
      });

      expect(result).toEqual(created);
      expect(mockMessagesService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Hello',
          body: 'World',
          recipients: ['user-2'],
          recipient_type: 'individual',
        }),
        'user-1',
      );
    });

    it('should use defaults for optional fields', async () => {
      mockMessagesService.create.mockResolvedValue({ id: 'msg-2' });

      await service.sendMessage({
        tenant_id: 'tenant-1',
        sender_id: 'user-1',
        subject: 'Test',
        body: 'Body',
      });

      expect(mockMessagesService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          recipients: [],
          recipient_type: 'individual',
        }),
        'user-1',
      );
    });
  });

  // =========================================================================
  // getMessage
  // =========================================================================
  describe('getMessage', () => {
    it('should delegate to messagesService.findOne', async () => {
      (mockMessagesService as any).findOne = jest
        .fn()
        .mockResolvedValue({ id: 'msg-1' });

      const result = await service.getMessage('msg-1', 'tenant-1', 'user-1');

      expect(result).toEqual({ id: 'msg-1' });
    });
  });

  // =========================================================================
  // updateMessage
  // =========================================================================
  describe('updateMessage', () => {
    it('should update message when caller is sender', async () => {
      (mockPrismaService.messages as any).findFirst = jest
        .fn()
        .mockResolvedValue({ id: 'msg-1', sender_id: 'user-1' });
      (mockPrismaService.messages as any).update = jest
        .fn()
        .mockResolvedValue({ id: 'msg-1', subject: 'Updated' });

      const result = await service.updateMessage(
        'msg-1',
        { subject: 'Updated' },
        'tenant-1',
        'user-1',
      );

      expect(result.subject).toBe('Updated');
      expect(mockPrismaService.messages.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'msg-1', tenant_id: 'tenant-1', sender_id: 'user-1' },
        }),
      );
    });

    it('should throw ForbiddenException when message not found or not sender', async () => {
      (mockPrismaService.messages as any).findFirst = jest
        .fn()
        .mockResolvedValue(null);

      await expect(
        service.updateMessage('msg-1', { subject: 'X' }, 'tenant-1', 'user-1'),
      ).rejects.toThrow('Message not found or access denied');
    });
  });

  // =========================================================================
  // deleteMessage
  // =========================================================================
  describe('deleteMessage', () => {
    it('delegates participant-aware sender/recipient deletion', async () => {
      mockMessagesService.delete.mockResolvedValue({
        success: true,
        deletedFor: 'self',
      });

      const result = await service.deleteMessage('msg-1', 'tenant-1', 'user-1');

      expect(result).toEqual({ success: true, deletedFor: 'self' });
      expect(mockMessagesService.delete).toHaveBeenCalledWith(
        'msg-1',
        'user-1',
        'tenant-1',
      );
    });
  });

  // =========================================================================
  // getAnnouncements
  // =========================================================================
  describe('getAnnouncements', () => {
    it('passes the authenticated userId + audience filter and gates drafts for non-staff', async () => {
      mockAnnouncementsService.findAll.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 25, hasMore: false },
      });

      const result = await service.getAnnouncements(
        'tenant-1',
        'user-1',
        ['student'] as any,
        { target_audience: 'students' },
        2,
        10,
      );

      expect(result.data).toEqual([]);
      // userId is threaded through (NOT an arbitrary tenant profile); the
      // audience filter is forwarded; includeUnpublished=false for a student.
      expect(mockAnnouncementsService.findAll).toHaveBeenCalledWith(
        'user-1',
        2,
        10,
        'students',
        false,
        [],
      );
    });

    it('lets staff (admin) see unpublished drafts', async () => {
      mockAnnouncementsService.findAll.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 25, hasMore: false },
      });

      await service.getAnnouncements('tenant-1', 'user-1', ['admin'] as any);

      expect(mockAnnouncementsService.findAll).toHaveBeenCalledWith(
        'user-1',
        1,
        25,
        undefined,
        true,
        [],
      );
    });

    it('returns empty result when userId or tenant is missing', async () => {
      const result = await service.getAnnouncements('tenant-1', '', []);

      expect(result.data).toEqual([]);
      expect(result.meta.total).toBe(0);
    });
  });

  // =========================================================================
  // createAnnouncement
  // =========================================================================
  describe('createAnnouncement', () => {
    it('should delegate to announcementsService.create', async () => {
      mockAnnouncementsService.create.mockResolvedValue({
        id: 'ann-1',
        title: 'Test',
      });

      const result = await service.createAnnouncement({
        tenant_id: 'tenant-1',
        created_by: 'user-1',
        title: 'Test',
        content: 'Content',
        target_audience: 'staff',
        priority: 'high',
      });

      expect(result.id).toBe('ann-1');
      expect(mockAnnouncementsService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Test',
          content: 'Content',
          target_audience: 'staff',
          priority: 'high',
        }),
        'user-1',
        [],
      );
    });

    it('should publish the announcement (not leave it a silent draft)', async () => {
      mockAnnouncementsService.create.mockResolvedValue({ id: 'ann-pub' });

      await service.createAnnouncement({
        tenant_id: 'tenant-1',
        created_by: 'user-1',
        title: 'Live',
        content: 'Now',
      });

      const [payload] = mockAnnouncementsService.create.mock.calls.at(-1)!;
      expect(payload.is_published).toBe(true);
      expect(payload.publish_at).toBeInstanceOf(Date);
    });

    it('should use default target_audience and priority', async () => {
      mockAnnouncementsService.create.mockResolvedValue({ id: 'ann-2' });

      await service.createAnnouncement({
        tenant_id: 'tenant-1',
        created_by: 'user-1',
        title: 'T',
        content: 'C',
      });

      expect(mockAnnouncementsService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          target_audience: 'all',
          priority: 'normal',
        }),
        'user-1',
        [],
      );
    });

    it('should map class_id to target_class_id and parse expires_at', async () => {
      mockAnnouncementsService.create.mockResolvedValue({ id: 'ann-3' });

      await service.createAnnouncement({
        tenant_id: 'tenant-1',
        created_by: 'user-1',
        title: 'T',
        content: 'C',
        class_id: 'class-9',
        expires_at: '2026-04-30',
      });

      const [payload] = mockAnnouncementsService.create.mock.calls.at(-1)!;
      expect(payload.target_class_id).toBe('class-9');
      expect(payload.expires_at).toBeInstanceOf(Date);
      expect((payload.expires_at as Date).toISOString()).toContain(
        '2026-04-30',
      );
    });

    it('should omit target_class_id/expires_at when not provided', async () => {
      mockAnnouncementsService.create.mockResolvedValue({ id: 'ann-4' });

      await service.createAnnouncement({
        tenant_id: 'tenant-1',
        created_by: 'user-1',
        title: 'T',
        content: 'C',
      });

      const [payload] = mockAnnouncementsService.create.mock.calls.at(-1)!;
      expect(payload).not.toHaveProperty('target_class_id');
      expect(payload).not.toHaveProperty('expires_at');
    });
  });

  // =========================================================================
  // getNotifications
  // =========================================================================
  describe('getNotifications', () => {
    it('should delegate to notificationService.getUserNotifications', async () => {
      (mockNotificationService as any).getUserNotifications = jest
        .fn()
        .mockResolvedValue([]);

      const result = await service.getNotifications('user-1', 'tenant-1');

      expect(result).toEqual([]);
      expect(
        (mockNotificationService as any).getUserNotifications,
      ).toHaveBeenCalledWith('user-1', 'tenant-1');
    });
  });

  // =========================================================================
  // markNotificationsRead
  // =========================================================================
  describe('markNotificationsRead', () => {
    it('marks the batch in ONE scoped updateMany (no per-id N+1)', async () => {
      // R68-05: delegates to a single markManyAsRead instead of looping
      // markAsRead per id; count is the number actually transitioned.
      (mockNotificationService as any).markManyAsRead = jest
        .fn()
        .mockResolvedValue(2);

      const result = await service.markNotificationsRead(
        ['n1', 'n2'],
        'user-1',
        'tenant-1',
      );

      expect(result).toEqual({ success: true, count: 2 });
      expect(
        (mockNotificationService as any).markManyAsRead,
      ).toHaveBeenCalledTimes(1);
      expect(
        (mockNotificationService as any).markManyAsRead,
      ).toHaveBeenCalledWith(['n1', 'n2'], 'user-1', 'tenant-1');
    });

    it('caps the batch at 500 ids before the updateMany', async () => {
      const many = jest.fn().mockResolvedValue(500);
      (mockNotificationService as any).markManyAsRead = many;
      const ids = Array.from({ length: 600 }, (_, i) => `n-${i}`);

      await service.markNotificationsRead(ids, 'user-1', 'tenant-1');

      expect(many.mock.calls[0][0]).toHaveLength(500);
    });
  });

  // =========================================================================
  // sendBroadcast
  // =========================================================================
  describe('sendBroadcast', () => {
    it('delegates to the broadcast dispatch service (real delivery)', async () => {
      const input = {
        tenant_id: 'tenant-1',
        sender_id: 'user-1',
        message: 'Hello everyone',
        recipient_type: 'all',
      };
      const result = await service.sendBroadcast(input);
      expect(mockBroadcastDispatch.dispatch).toHaveBeenCalledWith({
        ...input,
        capability_roles: BROADCAST_ADMIN_CAPABILITY_ROLES,
      });
      expect(result).toEqual({ id: 'b-1', status: 'sent', recipientCount: 3 });
    });
  });

  // =========================================================================
  // getBroadcasts
  // =========================================================================
  describe('getBroadcasts', () => {
    it('uses only ADMIN/PRINCIPAL role rows to scope school broadcast history', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ]);
      mockPrismaService.broadcast_logs.findMany.mockResolvedValueOnce([
        { id: 'bl-1' },
      ]);

      const result = await service.getBroadcasts('tenant-1', 'admin-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'admin-1', tenant_id: 'tenant-1' },
        select: { role: true, organization_id: true },
        distinct: ['role', 'organization_id'],
      });
      expect(mockPrismaService.broadcast_logs.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          AND: [
            {
              OR: [
                { organization_id: { in: ['school-a'] } },
                { organization_id: null },
              ],
            },
          ],
        },
        orderBy: { created_at: 'desc' },
        take: 50,
      });
    });
  });

  describe('getAnnouncement', () => {
    it('gates drafts for a non-staff caller (includeUnpublished=false)', async () => {
      mockAnnouncementsService.findOne = jest.fn().mockResolvedValue({});
      await service.getAnnouncement('a1', 't1', ['parent'] as any, 'u1');
      // The 4th arg is the caller's user id: it lets findOne apply the SAME
      // per-role/per-enrolment audience predicate as the list endpoint, so a
      // by-id fetch cannot read a post targeted at another audience or class.
      expect(mockAnnouncementsService.findOne).toHaveBeenCalledWith(
        'a1',
        't1',
        false,
        'u1',
        [],
      );
    });

    it('lets staff fetch a draft by id (includeUnpublished=true)', async () => {
      mockAnnouncementsService.findOne = jest.fn().mockResolvedValue({});
      await service.getAnnouncement('a1', 't1', ['principal'] as any, 'u1');
      expect(mockAnnouncementsService.findOne).toHaveBeenCalledWith(
        'a1',
        't1',
        true,
        'u1',
        [],
      );
    });
  });
  describe('updateAnnouncement', () => {
    it('should delegate', async () => {
      mockAnnouncementsService.update = jest.fn().mockResolvedValue({});
      await service.updateAnnouncement('a1', { title: 'New' }, 't1');
      expect(mockAnnouncementsService.update).toHaveBeenCalledWith(
        'a1',
        { title: 'New' },
        't1',
        [],
      );
    });
    it('should delegate publish/unpublish via is_published', async () => {
      mockAnnouncementsService.update = jest.fn().mockResolvedValue({});
      await service.updateAnnouncement('a1', { is_published: false }, 't1');
      expect(mockAnnouncementsService.update).toHaveBeenCalledWith(
        'a1',
        { is_published: false },
        't1',
        [],
      );
    });
  });
  describe('deleteAnnouncement', () => {
    it('should delegate', async () => {
      mockAnnouncementsService.remove = jest.fn().mockResolvedValue({});
      await service.deleteAnnouncement('a1', 't1');
      expect(mockAnnouncementsService.remove).toHaveBeenCalledWith(
        'a1',
        't1',
        [],
      );
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: updateMessage — body truthy (L77 arm=1)
  // ====================================================================
  describe('updateMessage — body provided', () => {
    it('updateMessage checks sender and tenant ownership, then writes only the provided body', async () => {
      const messages = {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'm1', sender_id: 'u1', tenant_id: 'tn1' }),
        update: jest.fn().mockResolvedValue({ id: 'm1' }),
      };
      Object.assign(mockPrismaService, { messages: messages });
      const result = await service.updateMessage(
        'm1',
        { body: 'Updated body' },
        'tn1',
        'u1',
      );
      expect(result).toEqual({ id: 'm1' });
      expect(messages.findFirst.mock.calls).toEqual([
        [{ where: { id: 'm1', tenant_id: 'tn1', sender_id: 'u1' } }],
      ]);
      expect(messages.update).toHaveBeenCalledTimes(1);
      expect(messages.update.mock.calls[0][0]).toMatchObject({
        where: { id: 'm1' },
        data: { body: 'Updated body' },
      });
    });
  });
});
