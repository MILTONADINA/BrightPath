import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateMessageDto,
  ContentType,
  MessagesQueryDto,
  MessageResponseDto,
  MessageSenderDto,
  ConversationResponseDto,
  ConversationParticipantDto,
  PaginatedMessagesResponseDto,
  ConversationPageMetaDto,
  PaginatedConversationsResponseDto,
  UpdateReadReceiptDto,
} from './index';

describe('Messages DTO barrel exports', () => {
  it('should export all DTO classes and enums', () => {
    expect(CreateMessageDto).toBeDefined();
    expect(ContentType).toBeDefined();
    expect(MessagesQueryDto).toBeDefined();
    expect(MessageResponseDto).toBeDefined();
    expect(MessageSenderDto).toBeDefined();
    expect(ConversationResponseDto).toBeDefined();
    expect(ConversationParticipantDto).toBeDefined();
    expect(PaginatedMessagesResponseDto).toBeDefined();
    expect(ConversationPageMetaDto).toBeDefined();
    expect(PaginatedConversationsResponseDto).toBeDefined();
    expect(UpdateReadReceiptDto).toBeDefined();
  });

  describe('ContentType enum', () => {
    it('should have expected values', () => {
      expect(ContentType.TEXT).toBe('text');
      expect(ContentType.IMAGE).toBe('image');
      expect(ContentType.FILE).toBe('file');
      expect(ContentType.SYSTEM).toBe('system');
    });
  });

  describe('CreateMessageDto', () => {
    it('should pass validation with all required fields', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: 'Hello, how is my child performing?',
        clientMessageId: 'client-uuid-1234',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail when conversationId is missing', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        content: 'Hello',
        clientMessageId: 'abc',
      });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'conversationId')).toBeDefined();
    });

    it('should fail when conversationId is not a UUID', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        conversationId: 'not-uuid',
        content: 'Hello',
        clientMessageId: 'abc',
      });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'conversationId')).toBeDefined();
    });

    it('should fail when content is empty and no attachmentUrl is present', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: '',
        clientMessageId: 'abc',
      });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'content')).toBeDefined();
    });

    it('should pass with empty content when an attachmentUrl is present (image-only message)', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: '',
        contentType: ContentType.IMAGE,
        attachmentUrl: 'https://storage.example.com/messages/photo.jpg',
        clientMessageId: 'abc',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('rejects an attachmentUrl longer than 2048 characters', async () => {
      const base = {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: '',
        contentType: ContentType.IMAGE,
        clientMessageId: 'abc',
      };
      const url = (n: number) =>
        `https://storage.example.com/${'a'.repeat(n - 28)}`;
      const ok = await validate(
        plainToInstance(CreateMessageDto, {
          ...base,
          attachmentUrl: url(2048),
        }),
      );
      expect(ok).toHaveLength(0);
      const tooLong = await validate(
        plainToInstance(CreateMessageDto, {
          ...base,
          attachmentUrl: url(2049),
        }),
      );
      expect(tooLong.map((e) => e.property)).toContain('attachmentUrl');
    });

    const ATTACH = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';
    const withAttachment = (content: unknown) =>
      plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        attachmentFileId: ATTACH,
        content,
        clientMessageId: 'abc',
      });

    it('allows omitted or empty content with an attachmentFileId', async () => {
      expect(await validate(withAttachment(undefined))).toHaveLength(0);
      expect(await validate(withAttachment(''))).toHaveLength(0);
      expect(await validate(withAttachment('caption'))).toHaveLength(0);
    });

    it('still validates content that IS sent alongside an attachment', async () => {
      for (const bad of [12345, { a: 1 }, 'x'.repeat(10001)]) {
        const errors = await validate(withAttachment(bad));
        expect(errors.find((e) => e.property === 'content')).toBeDefined();
      }
    });

    it('requires content when there is no attachment, even if omitted', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        clientMessageId: 'abc',
      });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'content')).toBeDefined();
    });

    it('should fail when content exceeds max length', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: 'x'.repeat(10001),
        clientMessageId: 'abc',
      });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'content')).toBeDefined();
    });

    it('should fail when clientMessageId is missing', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: 'Hello',
      });
      const errors = await validate(dto);
      expect(
        errors.find((e) => e.property === 'clientMessageId'),
      ).toBeDefined();
    });

    it('accepts the 255-character idempotency contract and rejects 256', async () => {
      const accepted = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: 'Hello',
        clientMessageId: 'x'.repeat(255),
      });
      const rejected = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: 'Hello',
        clientMessageId: 'x'.repeat(256),
      });
      expect(await validate(accepted)).toHaveLength(0);
      expect(
        (await validate(rejected)).find(
          (error) => error.property === 'clientMessageId',
        )?.constraints,
      ).toHaveProperty('maxLength');
    });

    it('should accept optional contentType', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: 'Hello',
        clientMessageId: 'abc',
        contentType: ContentType.IMAGE,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should reject invalid contentType', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: 'Hello',
        clientMessageId: 'abc',
        contentType: 'invalid-type',
      });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'contentType')).toBeDefined();
    });

    it('should accept optional replyToId as UUID', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: 'Replying',
        clientMessageId: 'abc',
        replyToId: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should reject non-UUID replyToId', async () => {
      const dto = plainToInstance(CreateMessageDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        content: 'Replying',
        clientMessageId: 'abc',
        replyToId: 'not-a-uuid',
      });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'replyToId')).toBeDefined();
    });
  });

  describe('MessagesQueryDto', () => {
    it('should pass with valid conversationId', async () => {
      const dto = plainToInstance(MessagesQueryDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail when conversationId is missing', async () => {
      const dto = plainToInstance(MessagesQueryDto, {});
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    });

    it('should accept optional limit within range', async () => {
      const dto = plainToInstance(MessagesQueryDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        limit: 50,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should reject limit > 100', async () => {
      const dto = plainToInstance(MessagesQueryDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        limit: 101,
      });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'limit')).toBeDefined();
    });

    it('should reject limit < 1', async () => {
      const dto = plainToInstance(MessagesQueryDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        limit: 0,
      });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'limit')).toBeDefined();
    });

    it('should accept a valid UUID after cursor', async () => {
      const dto = plainToInstance(MessagesQueryDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        after: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should reject a non-UUID after cursor', async () => {
      const dto = plainToInstance(MessagesQueryDto, {
        conversationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        after: 'not-a-uuid',
      });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'after')).toBeDefined();
    });
  });

  describe('UpdateReadReceiptDto', () => {
    it('should pass with valid UUID', async () => {
      const dto = plainToInstance(UpdateReadReceiptDto, {
        lastReadMessageId: 'c3d4e5f6-a7b8-4012-bdef-123456789012',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail when lastReadMessageId is missing', async () => {
      const dto = plainToInstance(UpdateReadReceiptDto, {});
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    });

    it('should fail when lastReadMessageId is not a UUID', async () => {
      const dto = plainToInstance(UpdateReadReceiptDto, {
        lastReadMessageId: 'not-a-uuid',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    });
  });

  describe('Response DTOs (instantiation)', () => {
    it('should instantiate MessageSenderDto', () => {
      const dto = new MessageSenderDto();
      dto.id = 'user-1';
      dto.displayName = 'John';
      expect(dto.id).toBe('user-1');
    });

    it('should instantiate MessageResponseDto', () => {
      const dto = new MessageResponseDto();
      dto.id = 'msg-1';
      dto.conversationId = 'conv-1';
      dto.content = 'Hello';
      dto.contentType = 'text';
      dto.isEdited = false;
      dto.createdAt = '2026-01-01T00:00:00Z';
      expect(dto.id).toBe('msg-1');
    });

    it('should instantiate ConversationResponseDto', () => {
      const dto = new ConversationResponseDto();
      dto.id = 'conv-1';
      dto.type = 'direct';
      dto.participants = [];
      dto.unreadCount = 0;
      dto.createdAt = '2026-01-01T00:00:00Z';
      expect(dto.type).toBe('direct');
    });

    it('should instantiate ConversationParticipantDto', () => {
      const dto = new ConversationParticipantDto();
      dto.userId = 'user-1';
      dto.role = 'member';
      dto.joinedAt = '2026-01-01T00:00:00Z';
      expect(dto.role).toBe('member');
    });

    it('should instantiate PaginatedMessagesResponseDto', () => {
      const dto = new PaginatedMessagesResponseDto();
      dto.data = [];
      dto.hasMore = false;
      dto.nextCursor = null;
      expect(dto.hasMore).toBe(false);
    });

    it('should instantiate PaginatedConversationsResponseDto', () => {
      const meta = new ConversationPageMetaDto();
      meta.total = 0;
      meta.limit = 50;
      meta.hasMore = false;
      meta.nextCursor = null;
      const dto = new PaginatedConversationsResponseDto();
      dto.data = [];
      dto.meta = meta;
      expect(dto.meta.hasMore).toBe(false);
    });
  });
});
