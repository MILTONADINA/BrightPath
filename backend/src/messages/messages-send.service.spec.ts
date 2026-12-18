import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { MessagesSendService } from './messages-send.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { DomainException } from '../common/errors/domain.exception';
import { FilesStorageService } from '../files/files-storage.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { PROMOTED_BUCKET } from '../files/file-object-store.port';
import { ContentType, CreateMessageDto } from './dto/create-message.dto';

describe('MessagesSendService', () => {
  let service: MessagesSendService;
  let conversations: MessagesConversationsService;

  const mockPrismaService = {
    conversation_messages: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    conversations: {
      update: jest.fn(),
    },
    comm_message_suppressions: {
      createMany: jest.fn(),
    },
    conversation_participants: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    file_records: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    // FR-028 current-reader re-check: no relationship-bound role by default.
    user_roles: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    // FR-001 hidden counterparts: no active block in either direction.
    comm_user_blocks: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    // FR-010 moderation: no live message restriction by default.
    comm_moderation_restrictions: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    // FR-016: no report, so no restored version is projected.
    comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn((fn) => fn(mockPrismaService)),
  };

  const mockNotificationService = {
    sendNotification: jest.fn(),
  };

  const mockFilesStorageService = {
    getSignedDownloadUrl: jest.fn(),
  };

  const mockSendPolicy = {
    assertCanSend: jest.fn().mockResolvedValue(new Set<string>()),
  };

  const dto = {
    conversationId: 'conv-1',
    content: 'Hello!',
    contentType: 'text',
    clientMessageId: 'client-msg-1',
  };
  const senderId = 'user-1';
  const tenantId = 'tenant-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesSendService,
        MessagesConversationsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: FilesStorageService, useValue: mockFilesStorageService },
        { provide: ConversationSendPolicyService, useValue: mockSendPolicy },
      ],
    }).compile();

    service = module.get<MessagesSendService>(MessagesSendService);
    conversations = module.get(MessagesConversationsService);

    // verifyParticipant passes
    mockPrismaService.conversation_participants.findFirst.mockResolvedValue({
      user_id: senderId,
      conversation_id: 'conv-1',
    });
    // No idempotent hit by default
    mockPrismaService.conversation_messages.findFirst.mockResolvedValue(null);
    // Notification helpers
    mockPrismaService.conversation_participants.findMany.mockResolvedValue([]);
    mockPrismaService.profiles.findUnique.mockResolvedValue({
      full_name: 'User',
    });
    mockPrismaService.file_records.findFirst.mockResolvedValue(null);
    mockFilesStorageService.getSignedDownloadUrl.mockResolvedValue(undefined);
    mockSendPolicy.assertCanSend.mockResolvedValue(new Set<string>());
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('persists a confirmed file id and links it to this message in the same transaction', async () => {
    mockPrismaService.profiles.findFirst.mockResolvedValue({
      organization_id: 'org-1',
    });
    mockPrismaService.file_records.findMany.mockResolvedValue([
      { id: 'file-1' },
    ]);
    mockPrismaService.file_records.updateMany.mockResolvedValue({ count: 1 });
    mockPrismaService.conversation_messages.create.mockImplementation(
      ({ data }) =>
        Promise.resolve({
          ...createdMsg,
          attachments: data.attachments,
        }),
    );
    mockPrismaService.conversations.update.mockResolvedValue({});

    const result = await service.sendMessage(
      { ...dto, contentType: ContentType.TEXT, attachmentFileId: 'file-1' },
      senderId,
      tenantId,
    );

    expect(
      mockPrismaService.conversation_messages.create.mock.calls[0][0].data
        .attachments,
    ).toEqual({
      clientMessageId: 'client-msg-1',
      fileId: 'file-1',
    });
    expect(mockPrismaService.file_records.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { in: ['file-1'] },
          organization_id: 'org-1',
          attached_entity_id: null,
        }),
        data: expect.objectContaining({
          attached_entity_type: 'conversation_message',
          attached_entity_id: 'msg-1',
        }),
      }),
    );
    // FR-025: the caller's provider upload URL is never echoed back.
    expect(result.attachmentUrl ?? '').not.toContain(
      '/storage/v1/object/sign/uploads/',
    );
  });

  it('mints a fresh attachment URL when an authorized participant reloads', async () => {
    mockPrismaService.conversation_messages.findMany.mockResolvedValue([
      {
        ...createdMsg,
        attachments: {
          clientMessageId: 'client-msg-1',
          fileId: 'file-1',
          path: 'tenant-1/chat_attachment/2026/file.jpg',
        },
      },
    ]);
    mockPrismaService.file_records.findFirst.mockResolvedValue({
      file_name: 'file.jpg',
      category: 'chat_attachment',
      lifecycle_state: 'USABLE',
      promoted_object_ref: 'promoted/tenant-1/file-1',
      promoted_digest: 'digest-1',
      verified_digest: 'digest-1',
    });
    mockFilesStorageService.getSignedDownloadUrl.mockResolvedValue(
      'https://storage/fresh?token=new',
    );

    const result = await conversations.listMessages(
      { conversationId: 'conv-1', limit: 50 },
      senderId,
      tenantId,
    );

    expect(result.data[0].attachmentUrl).toBe(
      'https://storage/fresh?token=new',
    );
    expect(mockFilesStorageService.getSignedDownloadUrl).toHaveBeenCalledWith(
      'promoted/tenant-1/file-1',
      'file.jpg',
      'chat_attachment',
      PROMOTED_BUCKET,
    );
  });

  it('rejects a file id unless it is a USABLE upload of this sender in this tenant and school', async () => {
    mockPrismaService.profiles.findFirst.mockResolvedValue({
      organization_id: 'org-1',
    });
    mockPrismaService.file_records.findMany.mockResolvedValue([]);

    await expect(
      service.sendMessage(
        { ...dto, contentType: ContentType.TEXT, attachmentFileId: 'file-1' },
        senderId,
        tenantId,
      ),
    ).rejects.toMatchObject({ code: 'MESSAGE.ATTACHMENT.NOT_ACCEPTED' });
    expect(mockPrismaService.file_records.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['file-1'] },
        tenant_id: tenantId,
        organization_id: 'org-1',
        uploaded_by: senderId,
        category: 'chat_attachment',
        deleted_at: null,
        // FR-025: only a USABLE file-lifecycle object may be attached.
        lifecycle_state: 'USABLE',
      },
      select: { id: true },
      take: 1,
    });
    expect(
      mockPrismaService.conversation_messages.create,
    ).not.toHaveBeenCalled();
  });

  const createdMsg = {
    id: 'msg-1',
    conversation_id: 'conv-1',
    sender_id: senderId,
    content: 'Hello!',
    message_type: 'text',
    reply_to_id: null,
    is_edited: false,
    attachments: { clientMessageId: 'client-msg-1' },
    created_at: new Date('2026-01-01'),
    updated_at: new Date('2026-01-01'),
    users: null,
  };

  describe('sendMessage', () => {
    it('should create a message and update the conversation', async () => {
      mockPrismaService.$transaction.mockImplementation(async (fn) =>
        fn(mockPrismaService),
      );
      mockPrismaService.conversation_messages.create.mockResolvedValue(
        createdMsg,
      );
      mockPrismaService.conversations.update.mockResolvedValue({});

      const result = await service.sendMessage(dto as any, senderId, tenantId);

      expect(result.id).toBe('msg-1');
      expect(result.content).toBe('Hello!');
      expect(mockPrismaService.conversation_messages.create).toHaveBeenCalled();
      expect(mockPrismaService.conversations.update).toHaveBeenCalled();
      expect(mockSendPolicy.assertCanSend).toHaveBeenCalledWith(
        'conv-1',
        senderId,
        tenantId,
      );
    });

    it('INV-TENANCY-001: never bumps another tenant conversation with the same id', async () => {
      mockPrismaService.$transaction.mockImplementation(async (fn) =>
        fn(mockPrismaService),
      );
      mockPrismaService.conversation_messages.create.mockResolvedValue(
        createdMsg,
      );
      const store = scopedRowStore('conversations', [
        { id: 'conv-1', tenant_id: 'tenant-foreign', last_message_at: null },
      ]);
      mockPrismaService.conversations.update.mockImplementation(store.update);
      const typedDto: CreateMessageDto = {
        ...dto,
        contentType: ContentType.TEXT,
      };

      await expect(
        service.sendMessage(typedDto, senderId, tenantId),
      ).rejects.toMatchObject({ code: 'P2025' });
      expect(mockPrismaService.conversations.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'conv-1', tenant_id: tenantId },
        }),
      );
      expect(store.rows[0].last_message_at).toBeNull();
    });

    it('FR-001 US-09.1: a group send still stores and notifies, but records and honours a per-recipient block suppression', async () => {
      mockPrismaService.$transaction.mockImplementation(async (fn) =>
        fn(mockPrismaService),
      );
      mockPrismaService.conversation_messages.create.mockResolvedValue(
        createdMsg,
      );
      mockPrismaService.conversations.update.mockResolvedValue({});
      mockSendPolicy.assertCanSend.mockResolvedValue(new Set(['user-2']));
      mockPrismaService.conversation_participants.findMany.mockResolvedValue([
        { user_id: senderId },
        { user_id: 'user-2' },
        { user_id: 'user-3' },
      ]);
      mockNotificationService.sendNotification.mockResolvedValue(undefined);

      const result = await service.sendMessage(dto as any, senderId, tenantId);
      await new Promise((resolve) => setImmediate(resolve));

      expect(result.id).toBe('msg-1');
      expect(
        mockPrismaService.comm_message_suppressions.createMany,
      ).toHaveBeenCalledWith({
        data: [
          {
            tenant_id: tenantId,
            conversation_id: 'conv-1',
            message_id: 'msg-1',
            recipient_id: 'user-2',
            reason: 'blocked',
          },
        ],
      });
      expect(mockNotificationService.sendNotification).toHaveBeenCalledTimes(1);
      expect(mockNotificationService.sendNotification).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-3' }),
      );
    });

    it('writes no suppression row when nobody is blocked', async () => {
      mockPrismaService.$transaction.mockImplementation(async (fn) =>
        fn(mockPrismaService),
      );
      mockPrismaService.conversation_messages.create.mockResolvedValue(
        createdMsg,
      );
      mockPrismaService.conversations.update.mockResolvedValue({});

      await service.sendMessage(dto as any, senderId, tenantId);

      expect(
        mockPrismaService.comm_message_suppressions.createMany,
      ).not.toHaveBeenCalled();
    });

    it('runs the shared send policy before any new message insert', async () => {
      mockSendPolicy.assertCanSend.mockRejectedValueOnce(
        new Error('recipient denied'),
      );

      await expect(
        service.sendMessage(dto as any, senderId, tenantId),
      ).rejects.toThrow('recipient denied');
      expect(
        mockPrismaService.conversation_messages.create,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    });

    it('should throw DomainException when sender is not a participant', async () => {
      mockPrismaService.conversation_participants.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.sendMessage(dto as any, senderId, tenantId),
      ).rejects.toThrow(DomainException);
    });

    it('should return existing message for idempotent clientMessageId', async () => {
      const existingMsg = {
        ...createdMsg,
        id: 'msg-existing',
        attachments: { clientMessageId: 'client-msg-1' },
      };
      mockPrismaService.conversation_messages.findFirst.mockResolvedValue(
        existingMsg,
      );

      const result = await service.sendMessage(dto as any, senderId, tenantId);

      expect(result.id).toBe('msg-existing');
      expect(mockSendPolicy.assertCanSend).not.toHaveBeenCalled();
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(
        mockPrismaService.conversation_messages.create,
      ).not.toHaveBeenCalled();
    });

    it('resolves a concurrent-replay P2002 race to the already-persisted row (atomic idempotency)', async () => {
      // The non-atomic pre-check passes (findFirst → null), but a concurrent
      // replay inserted first, so create() hits the client_message_id unique
      // index (P2002). The service must return the winner's row, not throw.
      const winner = {
        ...createdMsg,
        id: 'msg-winner',
        attachments: { clientMessageId: 'client-msg-1' },
      };
      mockPrismaService.conversation_messages.findFirst
        .mockResolvedValueOnce(null) // pre-check
        .mockResolvedValueOnce(winner); // post-P2002 fallback lookup
      mockPrismaService.$transaction.mockImplementation(async (fn) =>
        fn(mockPrismaService),
      );
      mockPrismaService.conversation_messages.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique violation', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      const result = await service.sendMessage(dto as any, senderId, tenantId);

      expect(result.id).toBe('msg-winner');
    });

    it('rethrows a P2002 when no winning row is found (not an idempotency hit)', async () => {
      mockPrismaService.conversation_messages.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      mockPrismaService.$transaction.mockImplementation(async (fn) =>
        fn(mockPrismaService),
      );
      mockPrismaService.conversation_messages.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique violation', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(
        service.sendMessage(dto as any, senderId, tenantId),
      ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    });

    it('should skip idempotency check when clientMessageId is absent', async () => {
      mockPrismaService.$transaction.mockImplementation(async (fn) =>
        fn(mockPrismaService),
      );
      mockPrismaService.conversation_messages.create.mockResolvedValue({
        ...createdMsg,
        id: 'msg-new',
        attachments: {},
      });
      mockPrismaService.conversations.update.mockResolvedValue({});

      const result = await service.sendMessage(
        { conversationId: 'conv-1', content: 'Hello!' } as any,
        senderId,
        tenantId,
      );

      expect(result.id).toBe('msg-new');
      expect(
        mockPrismaService.conversation_messages.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('should create a new message when existing has a different clientMessageId', async () => {
      // R70-02: dedup is now scoped to the clientMessageId via a JSON-path
      // filter, so a lookup for a NEW clientMessageId ('my-id') finds no row even
      // though a message with a different id exists — the query returns null and
      // a fresh message is created.
      mockPrismaService.conversation_messages.findFirst.mockResolvedValue(null);
      mockPrismaService.$transaction.mockImplementation(async (fn) =>
        fn(mockPrismaService),
      );
      mockPrismaService.conversation_messages.create.mockResolvedValue({
        ...createdMsg,
        id: 'msg-new',
        attachments: { clientMessageId: 'my-id' },
      });
      mockPrismaService.conversations.update.mockResolvedValue({});

      const result = await service.sendMessage(
        {
          conversationId: 'conv-1',
          content: 'Hello!',
          clientMessageId: 'my-id',
        } as any,
        senderId,
        tenantId,
      );

      expect(result.id).toBe('msg-new');
    });

    it('refuses a public attachment URL in the created message (FR-025)', async () => {
      mockPrismaService.$transaction.mockImplementation(async (fn) =>
        fn(mockPrismaService),
      );
      mockPrismaService.conversation_messages.create.mockResolvedValue({
        ...createdMsg,
        id: 'msg-attach',
        attachments: {
          clientMessageId: null,
          url: 'https://example.com/file.pdf',
        },
      });
      mockPrismaService.conversations.update.mockResolvedValue({});

      await expect(
        service.sendMessage(
          {
            conversationId: 'conv-1',
            content: 'Check this',
            attachmentUrl: 'https://example.com/file.pdf',
          } as any,
          senderId,
          tenantId,
        ),
      ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    });

    it('returns successfully even when the notification path rejects (non-fatal)', async () => {
      mockPrismaService.$transaction.mockImplementation(async (fn) =>
        fn(mockPrismaService),
      );
      mockPrismaService.conversation_messages.create.mockResolvedValue(
        createdMsg,
      );
      mockPrismaService.conversations.update.mockResolvedValue({});
      // Make the in-flight notify reject after sendMessage returns.
      mockPrismaService.conversation_participants.findMany.mockRejectedValueOnce(
        new Error('participant lookup down'),
      );

      const result = await service.sendMessage(dto as any, senderId, tenantId);
      expect(result.id).toBe('msg-1');

      // Allow the fire-and-forget .catch to settle.
      await new Promise((r) => setImmediate(r));
    });
  });

  describe('notifyConversationParticipants', () => {
    it('notifies recipients excluding the sender and truncates long previews', async () => {
      mockPrismaService.conversation_participants.findMany.mockResolvedValue([
        { user_id: senderId },
        { user_id: 'user-2' },
      ]);
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      mockNotificationService.sendNotification.mockResolvedValue(undefined);

      const longContent =
        'Hello world message that is longer than fifty characters to test truncation logic';

      await service.notifyConversationParticipants(
        'conv-1',
        senderId,
        tenantId,
        longContent,
      );

      expect(mockNotificationService.sendNotification).toHaveBeenCalledTimes(1);
      expect(mockNotificationService.sendNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-2',
          title: expect.stringContaining('someone'),
          message: longContent.slice(0, 50) + '...',
        }),
      );
    });

    it('excludes departed/removed participants from the notification fan-out', async () => {
      mockPrismaService.conversation_participants.findMany.mockResolvedValue(
        [],
      );
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await service.notifyConversationParticipants(
        'conv-1',
        senderId,
        tenantId,
        'hi',
      );

      expect(
        mockPrismaService.conversation_participants.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            conversation_id: 'conv-1',
            tenant_id: tenantId,
            left_at: null,
          }),
        }),
      );
    });

    it('uses the sender full name and short preview verbatim', async () => {
      mockPrismaService.conversation_participants.findMany.mockResolvedValue([
        { user_id: 'user-2' },
      ]);
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        full_name: 'Ada Lovelace',
      });
      mockNotificationService.sendNotification.mockResolvedValue(undefined);

      await service.notifyConversationParticipants(
        'conv-1',
        senderId,
        tenantId,
        'short',
      );

      expect(mockNotificationService.sendNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'New message from Ada Lovelace',
          message: 'short',
        }),
      );
    });
  });
});
