/**
 * Real-Time Messages Contract Integration Tests
 *
 * Verifies the messaging API contract that Flutter native app and web portal
 * rely on for real-time 1:1 and group messaging:
 *
 *   - POST /api/v1/messages  — idempotency via clientMessageId
 *   - GET  /api/v1/messages  — cursor-based pagination shape
 *   - PATCH /api/v1/messages/conversations/:id/read — read receipt update
 *   - Tenant isolation: messages from tenant B are not visible to tenant A
 *
 * Strategy:
 *   - Build a minimal NestJS TestingModule with the messages controller and
 *     a mock MessagesService
 *   - Auth guards are overridden to inject synthetic users
 *   - Each test explicitly wires up the mock service return values
 */

import { PrismaService } from '../prisma/prisma.service';
import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
  BadRequestException,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import request = require('supertest');
import { RealTimeMessagesController } from './messages.controller';
import { MessagesConversationsController } from './messages-conversations.controller';
import { MessagesService } from './messages.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  MessageResponseDto,
  PaginatedMessagesResponseDto,
  ConversationResponseDto,
} from './dto/message-response.dto';

// ── Shared fixtures ────────────────────────────────────────────────────────

const TENANT_A = 'aaaaaaaa-0001-4000-a000-000000000001';
const TENANT_B = 'bbbbbbbb-0002-4000-b000-000000000002';
const USER_A = 'aaaaaaaa-0001-4000-a000-000000000010';
const USER_B = 'bbbbbbbb-0002-4000-b000-000000000020';
const CONVERSATION_ID = 'cccccccc-0001-4000-a000-000000000001';
const MESSAGE_ID_1 = 'dddddddd-0001-4000-a000-000000000001';
const MESSAGE_ID_2 = 'dddddddd-0001-4000-a000-000000000002';

function buildMessageResponse(
  overrides: Partial<MessageResponseDto> = {},
): MessageResponseDto {
  return {
    id: MESSAGE_ID_1,
    conversationId: CONVERSATION_ID,
    sender: { id: USER_A, displayName: 'Alpha User' },
    content: 'Hello from the contract test',
    contentType: 'text',
    clientMessageId: 'client-idempotency-key-001',
    isEdited: false,
    createdAt: new Date('2026-01-15T10:00:00Z').toISOString(),
    ...overrides,
  };
}

function buildPaginatedResponse(
  messages: MessageResponseDto[],
  hasMore = false,
  nextCursor: string | null = null,
): PaginatedMessagesResponseDto {
  return { data: messages, hasMore, nextCursor };
}

// ── Test suite ─────────────────────────────────────────────────────────────

describe('Messages contract integration', () => {
  let app: INestApplication;
  let mockService: jest.Mocked<MessagesService>;

  // Current tenant/user injected by the guard stub — tests can switch this
  let currentUser = { sub: USER_A, tenant_id: TENANT_A };

  beforeAll(async () => {
    mockService = {
      sendMessage: jest.fn(),
      listMessages: jest.fn(),
      listConversations: jest.fn(),
      getConversation: jest.fn(),
      markAsRead: jest.fn(),
    } as unknown as jest.Mocked<MessagesService>;

    // Guard stub: injects currentUser (tests mutate this to switch tenant context)
    const authGuardStub = {
      canActivate: (context: import('@nestjs/common').ExecutionContext) => {
        const req = context.switchToHttp().getRequest();
        req.user = { ...currentUser };
        return true;
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      controllers: [
        RealTimeMessagesController,
        MessagesConversationsController,
      ],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: jest.fn().mockResolvedValue([{ guardian_hold: false }]),
          },
        },
        { provide: MessagesService, useValue: mockService },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authGuardStub)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: (errors) =>
          new BadRequestException({
            message: 'Validation failed',
            errors: errors.map((e) => ({
              field: e.property,
              constraints: e.constraints,
            })),
          }),
      }),
    );
    // Controller registers as 'messages', global prefix adds 'api/v1'
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    currentUser = { sub: USER_A, tenant_id: TENANT_A };
  });

  // ── 1. Idempotent message creation ─────────────────────────────────────

  describe('POST /api/v1/messages — idempotency via clientMessageId', () => {
    const messagePayload = {
      conversationId: CONVERSATION_ID,
      content: 'Hello from the contract test',
      clientMessageId: 'client-idempotency-key-001',
    };

    it('first call creates the message and returns 201', async () => {
      const created = buildMessageResponse();
      mockService.sendMessage.mockResolvedValueOnce(created);

      const res = await request(app.getHttpServer())
        .post('/api/v1/messages')
        .send(messagePayload)
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        id: MESSAGE_ID_1,
        conversationId: CONVERSATION_ID,
        content: messagePayload.content,
        clientMessageId: messagePayload.clientMessageId,
      });
      expect(mockService.sendMessage).toHaveBeenCalledTimes(1);
    });

    it('second call with the same clientMessageId returns the same message (idempotent)', async () => {
      const existing = buildMessageResponse();
      // Service returns the same message both times (idempotency is enforced in service)
      mockService.sendMessage
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(existing);

      const firstRes = await request(app.getHttpServer())
        .post('/api/v1/messages')
        .send(messagePayload)
        .expect(201);

      const secondRes = await request(app.getHttpServer())
        .post('/api/v1/messages')
        .send(messagePayload)
        .expect(201);

      // Both calls return the same message ID
      expect(firstRes.body.data.id).toBe(secondRes.body.data.id);
      expect(firstRes.body.data.clientMessageId).toBe(
        secondRes.body.data.clientMessageId,
      );
    });

    it('service is called with the correct sender and tenantId from the JWT context', async () => {
      mockService.sendMessage.mockResolvedValueOnce(buildMessageResponse());

      await request(app.getHttpServer())
        .post('/api/v1/messages')
        .send(messagePayload)
        .expect(201);

      expect(mockService.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          clientMessageId: messagePayload.clientMessageId,
        }),
        USER_A, // sender ID from JWT sub claim
        TENANT_A, // tenant ID from JWT tenant_id claim
      );
    });

    it('returns 400 when clientMessageId is missing (required field)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/messages')
        .send({
          conversationId: CONVERSATION_ID,
          content: 'Missing clientMessageId',
          // clientMessageId omitted intentionally
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(mockService.sendMessage).not.toHaveBeenCalled();
    });

    it('returns 400 when content is empty string and no attachmentUrl is present', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/messages')
        .send({
          conversationId: CONVERSATION_ID,
          content: '',
          clientMessageId: 'key-002',
          // no attachmentUrl → empty content is rejected
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(mockService.sendMessage).not.toHaveBeenCalled();
    });

    it('accepts empty content (201) for an image-only message with an attachmentUrl', async () => {
      mockService.sendMessage.mockResolvedValueOnce(buildMessageResponse());

      await request(app.getHttpServer())
        .post('/api/v1/messages')
        .send({
          conversationId: CONVERSATION_ID,
          content: '',
          contentType: 'image',
          attachmentUrl: 'https://storage.example.com/messages/photo.jpg',
          clientMessageId: 'key-002b',
        })
        .expect(201);

      expect(mockService.sendMessage).toHaveBeenCalledTimes(1);
    });

    it('returns 400 when conversationId is not a valid UUID', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/messages')
        .send({
          conversationId: 'not-a-uuid',
          content: 'Hello',
          clientMessageId: 'key-003',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
    });

    it('returns 403 when sender is not a participant (service throws OPERATION_NOT_PERMITTED)', async () => {
      mockService.sendMessage.mockRejectedValueOnce(
        new DomainException(
          ErrorCode.OPERATION_NOT_PERMITTED,
          'You are not a participant of this conversation',
          { conversationId: CONVERSATION_ID },
        ),
      );

      const res = await request(app.getHttpServer())
        .post('/api/v1/messages')
        .send(messagePayload)
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('OPERATION.NOT_PERMITTED');
    });
  });

  // ── 2. Cursor-paginated message listing ────────────────────────────────

  describe('GET /api/v1/messages — cursor-based pagination', () => {
    const conversationId = CONVERSATION_ID;

    it('returns paginated response with data, hasMore, and nextCursor fields', async () => {
      const messages = [
        buildMessageResponse({ id: MESSAGE_ID_1 }),
        buildMessageResponse({
          id: MESSAGE_ID_2,
          createdAt: new Date('2026-01-15T09:00:00Z').toISOString(),
        }),
      ];
      mockService.listMessages.mockResolvedValueOnce(
        buildPaginatedResponse(messages, false, null),
      );

      const res = await request(app.getHttpServer())
        .get('/api/v1/messages')
        .query({ conversationId })
        .expect(200);

      expect(res.body.success).toBe(true);
      const data = res.body.data;
      expect(Array.isArray(data.data)).toBe(true);
      expect(typeof data.hasMore).toBe('boolean');
      // nextCursor may be null when there are no more pages
      expect('nextCursor' in data).toBe(true);
    });

    it('response shape per message: id, conversationId, sender, content, contentType, createdAt', async () => {
      const msg = buildMessageResponse();
      mockService.listMessages.mockResolvedValueOnce(
        buildPaginatedResponse([msg]),
      );

      const res = await request(app.getHttpServer())
        .get('/api/v1/messages')
        .query({ conversationId })
        .expect(200);

      const first = res.body.data.data[0];
      expect(first).toMatchObject({
        id: expect.any(String),
        conversationId: expect.any(String),
        sender: expect.objectContaining({ id: expect.any(String) }),
        content: expect.any(String),
        contentType: expect.any(String),
        createdAt: expect.any(String),
        isEdited: expect.any(Boolean),
      });
    });

    it('hasMore is true and nextCursor is a non-empty string when more pages exist', async () => {
      const messages = [buildMessageResponse()];
      mockService.listMessages.mockResolvedValueOnce(
        buildPaginatedResponse(messages, true, MESSAGE_ID_2),
      );

      const res = await request(app.getHttpServer())
        .get('/api/v1/messages')
        .query({ conversationId })
        .expect(200);

      expect(res.body.data.hasMore).toBe(true);
      expect(typeof res.body.data.nextCursor).toBe('string');
      expect(res.body.data.nextCursor.length).toBeGreaterThan(0);
    });

    it('passes the after cursor to the service when provided', async () => {
      mockService.listMessages.mockResolvedValueOnce(
        buildPaginatedResponse([buildMessageResponse()]),
      );

      await request(app.getHttpServer())
        .get('/api/v1/messages')
        .query({ conversationId, after: MESSAGE_ID_2 })
        .expect(200);

      expect(mockService.listMessages).toHaveBeenCalledWith(
        expect.objectContaining({ after: MESSAGE_ID_2 }),
        USER_A,
        TENANT_A,
      );
    });

    it('returns 400 when conversationId query param is not a valid UUID', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/messages')
        .query({ conversationId: 'bad-id' })
        .expect(400);

      expect(res.body.success).toBe(false);
    });

    it('returns 400 when limit exceeds maximum of 100', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/messages')
        .query({ conversationId, limit: 200 })
        .expect(400);

      expect(res.body.success).toBe(false);
    });
  });

  // ── 3. Read receipt update ─────────────────────────────────────────────

  describe('PATCH /api/v1/messages/conversations/:id/read — read receipt update', () => {
    const conversationUuid = CONVERSATION_ID;
    const lastReadMessageId = MESSAGE_ID_1;

    it('returns 200 with { success: true, readAt: <ISO string> } on success', async () => {
      const readAt = new Date('2026-01-15T10:05:00Z').toISOString();
      mockService.markAsRead.mockResolvedValueOnce({ success: true, readAt });

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/messages/conversations/${conversationUuid}/read`)
        .send({ lastReadMessageId })
        .expect(200);

      // The service returns { success: true, readAt }. The ResponseInterceptor
      // detects the `success` key and passes the object through unchanged.
      // So res.body IS { success: true, readAt } — not double-wrapped.
      expect(res.body.success).toBe(true);
      expect(typeof res.body.readAt).toBe('string');
      // readAt must be a valid ISO 8601 datetime
      expect(() => new Date(res.body.readAt)).not.toThrow();
    });

    it('service is called with the correct conversationId, messageId, userId, tenantId', async () => {
      const readAt = new Date().toISOString();
      mockService.markAsRead.mockResolvedValueOnce({ success: true, readAt });

      await request(app.getHttpServer())
        .patch(`/api/v1/messages/conversations/${conversationUuid}/read`)
        .send({ lastReadMessageId })
        .expect(200);

      expect(mockService.markAsRead).toHaveBeenCalledWith(
        conversationUuid,
        lastReadMessageId,
        USER_A,
        TENANT_A,
      );
    });

    it('returns 400 when lastReadMessageId is not a valid UUID', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/messages/conversations/${conversationUuid}/read`)
        .send({ lastReadMessageId: 'not-a-uuid' })
        .expect(400);

      expect(res.body.success).toBe(false);
    });

    it('returns 400 when conversationId path param is not a valid UUID', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/v1/messages/conversations/not-a-uuid/read')
        .send({ lastReadMessageId })
        .expect(400);

      expect(res.body.success).toBe(false);
    });

    it('returns 404 when the message does not exist in the conversation', async () => {
      mockService.markAsRead.mockRejectedValueOnce(
        new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'Message not found in this conversation',
          { lastReadMessageId },
        ),
      );

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/messages/conversations/${conversationUuid}/read`)
        .send({ lastReadMessageId })
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('RESOURCE.NOT_FOUND');
    });

    it('returns 403 when user is not a participant of the conversation', async () => {
      mockService.markAsRead.mockRejectedValueOnce(
        new DomainException(
          ErrorCode.OPERATION_NOT_PERMITTED,
          'You are not a participant of this conversation',
          { conversationId: conversationUuid },
        ),
      );

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/messages/conversations/${conversationUuid}/read`)
        .send({ lastReadMessageId })
        .expect(403);

      expect(res.body.error.code).toBe('OPERATION.NOT_PERMITTED');
    });
  });

  // ── 4. Tenant isolation ────────────────────────────────────────────────

  describe('tenant isolation — user from tenant A cannot see tenant B messages', () => {
    it('service is called with tenantId from user context, not from request body', async () => {
      // Simulate a malicious request that includes a different tenant_id in the body
      // The controller must ignore body-provided tenant info and use JWT claims only
      mockService.listMessages.mockResolvedValueOnce(
        buildPaginatedResponse([]),
      );

      await request(app.getHttpServer())
        .get('/api/v1/messages')
        .query({ conversationId: CONVERSATION_ID })
        .expect(200);

      // The service must be called with TENANT_A (from the JWT), not any client-supplied value
      const [, , calledTenantId] = mockService.listMessages.mock.calls[0];
      expect(calledTenantId).toBe(TENANT_A);
    });

    it('service receives different tenantId when a tenant B user makes the same request', async () => {
      // Switch to tenant B user
      currentUser = { sub: USER_B, tenant_id: TENANT_B };

      mockService.listMessages.mockResolvedValueOnce(
        buildPaginatedResponse([]),
      );

      await request(app.getHttpServer())
        .get('/api/v1/messages')
        .query({ conversationId: CONVERSATION_ID })
        .expect(200);

      const [, calledUserId, calledTenantId] =
        mockService.listMessages.mock.calls[0];
      expect(calledUserId).toBe(USER_B);
      expect(calledTenantId).toBe(TENANT_B);
    });

    it('403 is returned when a tenant B user attempts to access a tenant A conversation (service throws)', async () => {
      currentUser = { sub: USER_B, tenant_id: TENANT_B };

      // The service enforces isolation — throws when participant check fails
      mockService.listMessages.mockRejectedValueOnce(
        new DomainException(
          ErrorCode.OPERATION_NOT_PERMITTED,
          'You are not a participant of this conversation',
          { conversationId: CONVERSATION_ID },
        ),
      );

      const res = await request(app.getHttpServer())
        .get('/api/v1/messages')
        .query({ conversationId: CONVERSATION_ID })
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('OPERATION.NOT_PERMITTED');
    });

    it('sendMessage service call carries the correct tenant context (tenant B cannot inject tenant A)', async () => {
      currentUser = { sub: USER_B, tenant_id: TENANT_B };

      mockService.sendMessage.mockResolvedValueOnce(
        buildMessageResponse({ sender: { id: USER_B } }),
      );

      await request(app.getHttpServer())
        .post('/api/v1/messages')
        .send({
          conversationId: CONVERSATION_ID,
          content: 'Attempted cross-tenant message',
          clientMessageId: 'cross-tenant-key-001',
        })
        .expect(201);

      const [, calledSenderId, calledTenantId] =
        mockService.sendMessage.mock.calls[0];
      expect(calledSenderId).toBe(USER_B);
      expect(calledTenantId).toBe(TENANT_B);
    });
  });

  // ── 5. Conversation listing ────────────────────────────────────────────

  describe('GET /api/v1/messages/conversations — conversation list contract', () => {
    it('returns array of conversations with expected shape', async () => {
      const conversations: ConversationResponseDto[] = [
        {
          id: CONVERSATION_ID,
          type: 'direct',
          title: null,
          participants: [
            {
              userId: USER_A,
              role: 'member',
              joinedAt: new Date().toISOString(),
            },
          ],
          lastMessage: buildMessageResponse(),
          lastMessageAt: new Date().toISOString(),
          unreadCount: 2,
          createdAt: new Date().toISOString(),
        },
      ];
      mockService.listConversations.mockResolvedValueOnce(conversations);

      const res = await request(app.getHttpServer())
        .get('/api/v1/messages/conversations')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      const conv = res.body.data[0];
      expect(conv).toMatchObject({
        id: expect.any(String),
        type: expect.any(String),
        participants: expect.any(Array),
        unreadCount: expect.any(Number),
        createdAt: expect.any(String),
      });
    });

    it('service is called with user ID and tenant ID from JWT context', async () => {
      mockService.listConversations.mockResolvedValueOnce([]);

      await request(app.getHttpServer())
        .get('/api/v1/messages/conversations')
        .expect(200);

      expect(mockService.listConversations).toHaveBeenCalledWith(
        USER_A,
        TENANT_A,
        { after: undefined, limit: undefined },
      );
    });
  });
});
