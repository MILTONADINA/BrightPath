import { Test, TestingModule } from '@nestjs/testing';
import { ConversationsCrudService } from './conversations-crud.service';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ConversationType,
  ConversationMessageType,
} from './dto/conversation-crud.dto';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { ConversationGroupCreationService } from './conversation-group-creation.service';

describe('ConversationsCrudService', () => {
  let service: ConversationsCrudService;
  let prisma: {
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    conversations: {
      create: jest.Mock;
      findFirst: jest.Mock;
      updateMany: jest.Mock;
    };
    conversation_participants: {
      createMany: jest.Mock;
      updateMany: jest.Mock;
      findMany: jest.Mock;
    };
    comm_user_blocks: { findMany: jest.Mock };
    comm_moderation_restrictions: { findMany: jest.Mock };
    comm_message_reports: { findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
    conversation_message_versions: { findFirst: jest.Mock; create: jest.Mock };
    conversation_messages: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    profiles: { findMany: jest.Mock; findFirst: jest.Mock };
    audit_logs: { createMany: jest.Mock };
  };
  let conversations: {
    verifyParticipant: jest.Mock;
    verifyCurrentReader: jest.Mock;
    getMessageTimestamp: jest.Mock;
    toMessageResponse: jest.Mock;
  };
  let send: { sendMessage: jest.Mock };
  let sendPolicy: { assertCanStartConversation: jest.Mock };
  let groups: { assertCanCreate: jest.Mock };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
      $queryRaw: jest.fn().mockResolvedValue([{ pg_advisory_xact_lock: null }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      conversations: {
        create: jest.fn().mockResolvedValue({
          id: 'c-1',
          type: 'group',
          title: 'Team',
        }),
        // No pre-existing direct thread by default; dedup short-circuit is off.
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      conversation_participants: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        // FR-001 history visibility: counterparts of the conversation.
        findMany: jest.fn().mockResolvedValue([]),
      },
      // FR-001 hidden counterparts: no active block in either direction.
      comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
      // FR-010 moderation: no live message restriction by default.
      comm_moderation_restrictions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      // FR-016: no report, so no restored version is projected.
      comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      conversation_messages: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      conversation_message_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
      // By default every requested participant resolves to an in-tenant profile.
      profiles: {
        findMany: jest.fn().mockResolvedValue([{ id: 'u-2' }]),
        findFirst: jest.fn().mockResolvedValue({ organization_id: 's-1' }),
      },
      // FR-029 rule 4: a new group records each initial member.
      audit_logs: { createMany: jest.fn().mockResolvedValue({ count: 2 }) },
    };
    conversations = {
      verifyParticipant: jest.fn().mockResolvedValue(undefined),
      verifyCurrentReader: jest.fn().mockResolvedValue(undefined),
      getMessageTimestamp: jest.fn(),
      toMessageResponse: jest.fn((m: { id: string }) => ({ id: m.id })),
    };
    send = { sendMessage: jest.fn().mockResolvedValue({ id: 'm-1' }) };
    sendPolicy = {
      assertCanStartConversation: jest.fn().mockResolvedValue(undefined),
    };

    // FR-029 rule 1: a group is opened under the group grant, not the send one.
    groups = { assertCanCreate: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsCrudService,
        { provide: PrismaService, useValue: prisma },
        { provide: MessagesConversationsService, useValue: conversations },
        { provide: MessagesSendService, useValue: send },
        { provide: ConversationSendPolicyService, useValue: sendPolicy },
        { provide: ConversationGroupCreationService, useValue: groups },
      ],
    }).compile();
    service = module.get(ConversationsCrudService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('createConversation', () => {
    it('stamps the caller tenant and includes the creator as a participant', async () => {
      const res = await service.createConversation(
        {
          type: ConversationType.GROUP,
          name: 'Team',
          participant_ids: ['u-2'],
        },
        'u-1',
        't-1',
      );
      expect(prisma.conversations.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 't-1',
            created_by: 'u-1',
          }),
        }),
      );
      const createManyArg =
        prisma.conversation_participants.createMany.mock.calls[0][0];
      const memberIds = createManyArg.data.map(
        (d: { user_id: string }) => d.user_id,
      );
      expect(memberIds).toEqual(expect.arrayContaining(['u-1', 'u-2']));
      expect(groups.assertCanCreate).toHaveBeenCalledWith(
        ['u-2'],
        'u-1',
        't-1',
      );
      expect(sendPolicy.assertCanStartConversation).not.toHaveBeenCalled();
      expect(res).toEqual({ id: 'c-1', type: 'group', title: 'Team' });
    });

    it('rejects an unauthorized recipient before creating a conversation', async () => {
      sendPolicy.assertCanStartConversation.mockRejectedValueOnce(
        new Error('recipient relationship denied'),
      );

      await expect(
        service.createConversation(
          { type: ConversationType.DIRECT, participant_ids: ['u-2'] },
          'u-1',
          't-1',
        ),
      ).rejects.toThrow('recipient relationship denied');
      expect(prisma.conversations.create).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects a narrowed participant set without revealing which id is foreign', async () => {
      // Only 'u-2' is in the caller tenant; silently dropping 'foreign' would
      // acknowledge a materially different queued/offline intent.
      prisma.profiles.findMany.mockResolvedValueOnce([{ id: 'u-2' }]);
      await expect(
        service.createConversation(
          {
            type: ConversationType.GROUP,
            name: 'Team',
            participant_ids: ['u-2', 'foreign'],
          },
          'u-1',
          't-1',
        ),
      ).rejects.toThrow('Conversation participants are no longer available');
      expect(prisma.profiles.findMany).toHaveBeenCalledWith({
        where: { id: { in: ['u-2', 'foreign'] }, tenant_id: 't-1' },
        select: { id: true },
        // filterParticipantsToTenant bounds the lookup to the unique id count
        // (here 2) so the unbounded-findMany guard is satisfied.
        take: 2,
      });
      expect(prisma.conversations.create).not.toHaveBeenCalled();
      expect(sendPolicy.assertCanStartConversation).not.toHaveBeenCalled();
      expect(
        prisma.conversation_participants.createMany,
      ).not.toHaveBeenCalled();
    });

    it('defaults a missing name to null and a null type to "direct"', async () => {
      prisma.conversations.create.mockResolvedValueOnce({
        id: 'c-2',
        type: null,
        title: null,
      });
      const res = await service.createConversation(
        { type: ConversationType.DIRECT, participant_ids: ['u-2'] },
        'u-1',
        't-1',
      );
      const createArg = prisma.conversations.create.mock.calls[0][0];
      expect(createArg.data.title).toBeNull();
      expect(res).toEqual({ id: 'c-2', type: 'direct', title: null });
    });

    it('reuses an existing direct thread instead of creating a duplicate (idempotency)', async () => {
      prisma.conversations.findFirst.mockResolvedValueOnce({
        id: 'c-existing',
        type: 'direct',
        title: null,
      });
      const res = await service.createConversation(
        { type: ConversationType.DIRECT, participant_ids: ['u-2'] },
        'u-1',
        't-1',
      );
      // The existing 1:1 thread is returned; no second conversation is created.
      expect(prisma.conversations.findFirst).toHaveBeenCalled();
      expect(prisma.conversations.create).not.toHaveBeenCalled();
      expect(prisma.$transaction).toHaveBeenCalled();
      expect(prisma.$executeRaw).toHaveBeenCalled();
      expect(res).toEqual({ id: 'c-existing', type: 'direct', title: null });
    });

    it('reactivates both departed members and the direct thread before returning it', async () => {
      prisma.conversations.findFirst.mockResolvedValueOnce({
        id: 'c-departed',
        type: 'direct',
        title: null,
        is_archived: true,
      });

      await expect(
        service.createConversation(
          { type: ConversationType.DIRECT, participant_ids: ['u-2'] },
          'u-1',
          't-1',
        ),
      ).resolves.toMatchObject({ id: 'c-departed' });

      expect(prisma.conversation_participants.updateMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't-1',
          conversation_id: 'c-departed',
          user_id: { in: ['u-1', 'u-2'] },
        },
        data: { left_at: null, updated_at: expect.any(Date) },
      });
      expect(prisma.conversations.updateMany).toHaveBeenCalledWith({
        where: { id: 'c-departed', tenant_id: 't-1' },
        data: { is_archived: false, updated_at: expect.any(Date) },
      });
    });

    it('does not dedup group conversations (repeatable by design)', async () => {
      await service.createConversation(
        {
          type: ConversationType.GROUP,
          name: 'Team',
          participant_ids: ['u-2'],
        },
        'u-1',
        't-1',
      );
      // type !== 'direct' skips the dedup lookup entirely.
      expect(prisma.conversations.findFirst).not.toHaveBeenCalled();
      expect(prisma.conversations.create).toHaveBeenCalled();
      expect(
        prisma.conversation_participants.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('listMessages', () => {
    it('verifies participation before reading, returns oldest-first', async () => {
      prisma.conversation_messages.findMany.mockResolvedValueOnce([
        { id: 'm2' },
        { id: 'm1' },
      ]);
      const res = await service.listMessages('c-1', 'u-1', 't-1', 50);
      // FR-028: history reload re-checks current relationship authority.
      expect(conversations.verifyCurrentReader).toHaveBeenCalledWith(
        'c-1',
        'u-1',
        't-1',
      );
      expect(res).toEqual([{ id: 'm1' }, { id: 'm2' }]);
    });

    it('caps the page size at 100', async () => {
      await service.listMessages('c-1', 'u-1', 't-1', 9999);
      expect(prisma.conversation_messages.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });

    it('scopes the compound before-cursor lookup to the conversation and tenant', async () => {
      const ts = new Date('2026-06-01T00:00:00.000Z');
      conversations.getMessageTimestamp.mockResolvedValueOnce(ts);
      prisma.conversation_messages.findMany.mockResolvedValueOnce([]);
      await service.listMessages('c-1', 'u-1', 't-1', 50, 'cursor-msg');
      expect(conversations.getMessageTimestamp).toHaveBeenCalledWith(
        'cursor-msg',
        'c-1',
        't-1',
      );
      const call = prisma.conversation_messages.findMany.mock.calls[0][0];
      // R69: tuple cursor so rows sharing the boundary timestamp aren't dropped.
      expect(call.where.OR).toEqual([
        { created_at: { lt: ts } },
        { created_at: ts, id: { lt: 'cursor-msg' } },
      ]);
      expect(call.orderBy).toEqual([{ created_at: 'desc' }, { id: 'desc' }]);
    });
  });

  describe('sendMessage', () => {
    it('delegates to the send service with an idempotency key', async () => {
      await service.sendMessage(
        {
          conversation_id: 'c-1',
          content: 'hi',
          message_type: ConversationMessageType.TEXT,
          clientMessageId: 'send-1',
        },
        'u-1',
        't-1',
      );
      expect(send.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          conversationId: 'c-1',
          content: 'hi',
          clientMessageId: 'send-1',
        }),
        'u-1',
        't-1',
      );
    });

    it('defaults the content type to TEXT when message_type is absent', async () => {
      await service.sendMessage(
        {
          conversation_id: 'c-1',
          content: 'plain',
          clientMessageId: 'send-2',
        },
        'u-1',
        't-1',
      );
      const payload = send.sendMessage.mock.calls[0][0];
      expect(payload.contentType).toBe('text');
    });
  });

  describe('markRead', () => {
    it('sets the last_read_at cursor for the caller', async () => {
      const res = await service.markRead('c-1', 'u-1', 't-1');
      expect(conversations.verifyParticipant).toHaveBeenCalled();
      expect(prisma.$executeRaw).toHaveBeenCalled();
      const sql = prisma.$executeRaw.mock.calls[0][0];
      expect(sql.strings.join(' ')).toContain('GREATEST');
      expect(sql.values).toEqual(expect.arrayContaining(['c-1', 'u-1', 't-1']));
      expect(res.success).toBe(true);
    });
  });

  describe('editMessage / deleteMessage tenant + ownership guards', () => {
    it('rejects editing another user message with OPERATION_NOT_PERMITTED', async () => {
      prisma.conversation_messages.findFirst.mockResolvedValueOnce({
        id: 'm-1',
        sender_id: 'someone-else',
        attachments: {},
      });
      await expect(
        service.editMessage('m-1', { content: 'x' }, 'u-1', 't-1'),
      ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    });

    it('404s deleting a message outside the caller tenant', async () => {
      prisma.conversation_messages.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.deleteMessage('m-1', 'u-1', 't-1'),
      ).rejects.toBeInstanceOf(DomainException);
      // The lookup is always tenant-scoped.
      expect(prisma.conversation_messages.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 't-1' }),
        }),
      );
    });

    it('soft-deletes an own message', async () => {
      prisma.conversation_messages.findFirst.mockResolvedValueOnce({
        id: 'm-1',
        sender_id: 'u-1',
        attachments: {},
      });
      prisma.conversation_messages.findFirst.mockResolvedValueOnce({
        content: 'hi',
      });
      prisma.conversation_messages.update.mockResolvedValueOnce({});
      const res = await service.deleteMessage('m-1', 'u-1', 't-1');
      expect(prisma.conversation_messages.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ is_deleted: true }),
        }),
      );
      expect(res).toEqual({ success: true });
    });

    it('edits an own message, preserving existing attachments', async () => {
      prisma.conversation_messages.findFirst.mockResolvedValueOnce({
        id: 'm-2',
        sender_id: 'u-1',
        attachments: { files: ['a.pdf'] },
      });
      prisma.conversation_messages.findFirst.mockResolvedValueOnce({
        content: 'before',
      });
      prisma.conversation_messages.update.mockResolvedValueOnce({ id: 'm-2' });
      const res = await service.editMessage(
        'm-2',
        { content: 'edited' },
        'u-1',
        't-1',
      );
      const arg = prisma.conversation_messages.update.mock.calls[0][0];
      expect(arg.data).toMatchObject({
        content: 'edited',
        is_edited: true,
        attachments: { files: ['a.pdf'] },
      });
      expect(res).toEqual({ id: 'm-2' });
    });

    it('edits an own message, defaulting null attachments to {}', async () => {
      prisma.conversation_messages.findFirst.mockResolvedValueOnce({
        id: 'm-3',
        sender_id: 'u-1',
        attachments: null,
      });
      prisma.conversation_messages.findFirst.mockResolvedValueOnce({
        content: 'before',
      });
      prisma.conversation_messages.update.mockResolvedValueOnce({ id: 'm-3' });
      await service.editMessage('m-3', { content: 'x' }, 'u-1', 't-1');
      const arg = prisma.conversation_messages.update.mock.calls[0][0];
      expect(arg.data.attachments).toEqual({});
    });
  });
});
