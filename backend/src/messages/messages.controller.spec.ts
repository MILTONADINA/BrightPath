import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException } from '@nestjs/common';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesQueryDto } from './dto/messages-query.dto';
import { UpdateReadReceiptDto } from './dto/update-read-receipt.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { RealTimeMessagesController } from './messages.controller';
import { MessagesConversationsController } from './messages-conversations.controller';
import { MessagesService } from './messages.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('RealTimeMessagesController', () => {
  let controller: RealTimeMessagesController;
  let conversationsController: MessagesConversationsController;
  let service: typeof mockService;

  const mockService = {
    sendMessage: jest.fn(),
    listMessages: jest.fn(),
    listConversations: jest.fn(),
    getConversation: jest.fn(),
    markAsRead: jest.fn(),
  };

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        RealTimeMessagesController,
        MessagesConversationsController,
      ],
      providers: [
        { provide: PrismaService, useValue: {} },
        { provide: MessagesService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<RealTimeMessagesController>(
      RealTimeMessagesController,
    );
    conversationsController = module.get<MessagesConversationsController>(
      MessagesConversationsController,
    );
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  describe('POST sendMessage', () => {
    it('should send a message', async () => {
      service.sendMessage.mockResolvedValue({ id: 'm1' });
      const result = await controller.sendMessage({} as any, req);
      expect(result).toEqual({ id: 'm1' });
    });
  });

  describe('GET endpoints', () => {
    it('should list messages', async () => {
      service.listMessages.mockResolvedValue({ data: [], hasMore: false });
      const result = await controller.listMessages({} as any, req);
      expect(result.data).toEqual([]);
    });

    it('should list conversations', async () => {
      service.listConversations.mockResolvedValue([]);
      expect(await conversationsController.listConversations(req)).toEqual([]);
    });

    it('should get conversation by id', async () => {
      service.getConversation.mockResolvedValue({ id: 'c1' });
      expect(await conversationsController.getConversation('c1', req)).toEqual({
        id: 'c1',
      });
    });
  });

  describe('PATCH markAsRead', () => {
    it('should mark messages as read', async () => {
      service.markAsRead.mockResolvedValue({
        success: true,
        readAt: '2026-01-01',
      });
      const result = await conversationsController.markAsRead(
        'c1',
        { lastReadMessageId: 'm1' } as any,
        req,
      );
      expect(result.success).toBe(true);
    });
  });

  describe('null tenant_id branch coverage', () => {
    function nullTenantReq() {
      const request = { user: { sub: 'u1' } };
      Reflect.set(request.user, 'tenant_id', null);
      expect(request.user).toEqual({ sub: 'u1', tenant_id: null });
      return request;
    }

    async function expectNullTenantRefusal(call: () => unknown) {
      await expect(Promise.resolve().then(call)).rejects.toThrow(
        new ForbiddenException('Tenant context required'),
      );
      for (const mock of Object.values(mockService)) {
        expect(mock).not.toHaveBeenCalled();
      }
    }

    it('listMessages with null tenant_id', async () => {
      await expectNullTenantRefusal(() =>
        controller.listMessages(new MessagesQueryDto(), nullTenantReq()),
      );
    });

    it('listConversations with null tenant_id', async () => {
      await expectNullTenantRefusal(() =>
        conversationsController.listConversations(nullTenantReq()),
      );
    });

    it('markAsRead with null tenant_id', async () => {
      await expectNullTenantRefusal(() =>
        conversationsController.markAsRead(
          'c1',
          { lastReadMessageId: 'm1' },
          nullTenantReq(),
        ),
      );
    });

    it('sendMessage with null tenant_id', async () => {
      await expectNullTenantRefusal(() =>
        controller.sendMessage(new CreateMessageDto(), nullTenantReq()),
      );
    });

    it('getConversation with null tenant_id', async () => {
      await expectNullTenantRefusal(() =>
        conversationsController.getConversation('c1', nullTenantReq()),
      );
    });
  });

  // ========== MISSING TENANT: FAIL CLOSED ==========
  // A token without a tenant must be refused before MessagesService runs
  // (its Prisma client is service_role: no tenant means no isolation).
  describe('a request without tenant_id', () => {
    const noTenantReq = () => ({ user: { sub: 'u1' } });
    it.each([
      [
        'sendMessage',
        'sendMessage',
        () => controller.sendMessage(new CreateMessageDto(), noTenantReq()),
      ],
      [
        'listMessages',
        'listMessages',
        () => controller.listMessages(new MessagesQueryDto(), noTenantReq()),
      ],
      [
        'listConversations',
        'listConversations',
        () => conversationsController.listConversations(noTenantReq()),
      ],
      [
        'getConversation',
        'getConversation',
        () => conversationsController.getConversation('c1', noTenantReq()),
      ],
      [
        'markAsRead',
        'markAsRead',
        () =>
          conversationsController.markAsRead(
            'c1',
            new UpdateReadReceiptDto(),
            noTenantReq(),
          ),
      ],
    ] as const)(
      '%s is refused with 403 and never reaches the service',
      async (_route, method, call) => {
        await expect(
          Promise.resolve().then((): unknown => call()),
        ).rejects.toThrow(new ForbiddenException('Tenant context required'));
        expect(mockService[method]).not.toHaveBeenCalled();
      },
    );
  });
});
