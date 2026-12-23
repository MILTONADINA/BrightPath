import { CommUpdateMessageDto } from './dto/comm-messages.dto';
import { CommMessagesQueryDto } from './dto/comm-messages.dto';
import { CommAnnouncementsQueryDto } from './dto/comm-announcements.dto';
import { CommCreateBroadcastDto } from './dto/comm-broadcast.dto';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationController } from './communication.controller';
import { CommunicationMessagesReadController } from './communication-messages-read.controller';
import { CommunicationAnnouncementsController } from './communication-announcements.controller';
import { CommunicationBroadcastsController } from './communication-broadcasts.controller';
import { CommunicationService } from './communication.service';
import { PrincipalService } from '../principal/principal.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../types/express';
import {
  CommCapabilityRouteGuard,
  CommSendPermissionGuard,
} from './comm-send-permission.guard';

describe('CommunicationController', () => {
  let controller: CommunicationController;
  let messagesReadController: CommunicationMessagesReadController;
  let announcementsController: CommunicationAnnouncementsController;
  let broadcastsController: CommunicationBroadcastsController;

  const mockCommunicationService = {
    getMessages: jest.fn(),
    sendMessage: jest.fn(),
    getMessage: jest.fn(),
    updateMessage: jest.fn(),
    deleteMessage: jest.fn(),
    getAnnouncements: jest.fn(),
    createAnnouncement: jest.fn(),
    getAnnouncement: jest.fn(),
    updateAnnouncement: jest.fn(),
    deleteAnnouncement: jest.fn(),
    getNotifications: jest.fn(),
    markNotificationsRead: jest.fn(),
    sendBroadcast: jest.fn(),
    getBroadcasts: jest.fn(),
  };

  const mockPrincipalService = {
    broadcastRecipientCounts: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string; userId: string }> = {},
    userRoles: string[] = ['admin'],
  ) =>
    ({
      user: {
        tenant_id: 'tenant-1',
        sub: 'user-1',
        userId: 'user-1',
        ...overrides,
      },
      userRoles,
      authorizedRoleRows: userRoles.map((role) => ({
        role,
        organization_id: 'org-1',
      })),
    }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        CommunicationController,
        CommunicationMessagesReadController,
        CommunicationAnnouncementsController,
        CommunicationBroadcastsController,
      ],
      providers: [
        { provide: CommunicationService, useValue: mockCommunicationService },
        { provide: PrincipalService, useValue: mockPrincipalService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CommSendPermissionGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CommCapabilityRouteGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<CommunicationController>(CommunicationController);
    messagesReadController = module.get<CommunicationMessagesReadController>(
      CommunicationMessagesReadController,
    );
    announcementsController = module.get<CommunicationAnnouncementsController>(
      CommunicationAnnouncementsController,
    );
    broadcastsController = module.get<CommunicationBroadcastsController>(
      CommunicationBroadcastsController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ========== MESSAGES ==========
  describe('getMessages', () => {
    it('should call service with tenant_id, userId, query, and pagination defaults', async () => {
      mockCommunicationService.getMessages.mockResolvedValue({
        data: [],
        total: 0,
      });
      const query = { folder: 'inbox' } as any;
      const result = await messagesReadController.getMessages(mockReq(), query);
      expect(mockCommunicationService.getMessages).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        query,
      );
      expect(result).toEqual({ data: [], total: 0 });
    });

    it('should use provided pagination values from the merged query DTO', async () => {
      const query = { page: 3, limit: 50 } as any;
      await messagesReadController.getMessages(mockReq(), query);
      expect(mockCommunicationService.getMessages).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        query,
      );
    });

    it('should fall back to userId when sub is missing', async () => {
      const req = {
        user: { tenant_id: 'tenant-1', userId: 'uid-1' },
      } as unknown as AuthenticatedRequest;
      await messagesReadController.getMessages(req, {} as any);
      expect(mockCommunicationService.getMessages).toHaveBeenCalledWith(
        'tenant-1',
        'uid-1',
        expect.anything(),
      );
    });
  });

  describe('sendMessage', () => {
    it('maps the single recipient_id into recipients[] so the message is actually delivered (R36-04)', async () => {
      const dto = {
        recipient_id: 'r1',
        subject: 'Hello',
        body: 'World',
      } as any;
      await controller.sendMessage(mockReq(), dto);
      // recipient_id must be lifted into recipients[] (the service writes a
      // message_recipients row per element; recipient_id alone delivers to nobody)
      // and NOT forwarded as a stray field.
      expect(mockCommunicationService.sendMessage).toHaveBeenCalledWith({
        subject: 'Hello',
        body: 'World',
        recipients: ['r1'],
        recipient_type: 'individual',
        tenant_id: 'tenant-1',
        sender_id: 'user-1',
      });
      const callArg = mockCommunicationService.sendMessage.mock.calls[0][0];
      expect(callArg.recipient_id).toBeUndefined();
    });

    it('forwards the complete recipient set as one atomic service call', async () => {
      await controller.sendMessage(mockReq(), {
        recipients: ['r1', 'r2', 'r1'],
        subject: 'One operation',
        body: 'Everyone receives this together',
      });
      expect(mockCommunicationService.sendMessage).toHaveBeenCalledTimes(1);
      expect(mockCommunicationService.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({ recipients: ['r1', 'r2'] }),
      );
    });
  });

  describe('getMessage', () => {
    it('should call service with id, tenant_id, and userId', async () => {
      mockCommunicationService.getMessage.mockResolvedValue({ id: 'm1' });
      const result = await messagesReadController.getMessage(mockReq(), 'm1');
      expect(mockCommunicationService.getMessage).toHaveBeenCalledWith(
        'm1',
        'tenant-1',
        'user-1',
      );
      expect(result).toEqual({ id: 'm1' });
    });
  });

  describe('updateMessage', () => {
    it('should call service with id, dto, tenant_id, and userId', async () => {
      const dto = { subject: 'Updated' } as any;
      await controller.updateMessage(mockReq(), 'm1', dto);
      expect(mockCommunicationService.updateMessage).toHaveBeenCalledWith(
        'm1',
        dto,
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('deleteMessage', () => {
    it('should call service with id, tenant_id, and userId', async () => {
      await controller.deleteMessage(mockReq(), 'm1');
      expect(mockCommunicationService.deleteMessage).toHaveBeenCalledWith(
        'm1',
        'tenant-1',
        'user-1',
      );
    });
  });

  // ========== ANNOUNCEMENTS — now in CommunicationAnnouncementsController ==========
  describe('getAnnouncements', () => {
    it('should call service with tenant, userId, roles, merged query DTO, and pagination defaults', async () => {
      mockCommunicationService.getAnnouncements.mockResolvedValue([]);
      // Single merged @Query DTO carrying a filter but no page/limit
      const query = { target_audience: 'students' } as any;
      await announcementsController.getAnnouncements(
        mockReq({}, ['student']),
        query,
      );
      expect(mockCommunicationService.getAnnouncements).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        ['student'],
        query,
        1,
        25,
        expect.any(Array),
      );
    });

    it('should read page/limit from the single merged query DTO', async () => {
      // Filter + pagination now arrive on ONE DTO (no second @Query param),
      // which is what lets forbidNonWhitelisted pass on real requests.
      await announcementsController.getAnnouncements(mockReq(), {
        target_audience: 'parents',
        page: 2,
        limit: 10,
      } as any);
      expect(mockCommunicationService.getAnnouncements).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        ['admin'],
        expect.objectContaining({ target_audience: 'parents' }),
        2,
        10,
        expect.any(Array),
      );
    });
  });

  describe('createAnnouncement', () => {
    it('should call service with tenant_id and created_by merged into dto', async () => {
      const dto = { title: 'School Closed', body: 'Due to weather' } as any;
      await announcementsController.createAnnouncement(mockReq(), dto);
      expect(mockCommunicationService.createAnnouncement).toHaveBeenCalledWith(
        {
          ...dto,
          tenant_id: 'tenant-1',
          created_by: 'user-1',
        },
        expect.any(Array),
      );
    });
  });

  describe('getAnnouncement', () => {
    it('should call service with id and tenant_id', async () => {
      mockCommunicationService.getAnnouncement.mockResolvedValue({ id: 'a1' });
      const result = await announcementsController.getAnnouncement(
        mockReq({}, ['parent']),
        'a1',
      );
      expect(mockCommunicationService.getAnnouncement).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        ['parent'],
        // caller user id — findOne needs it to apply the per-role audience gate
        'user-1',
        expect.any(Array),
      );
      expect(result).toEqual({ id: 'a1' });
    });
  });

  describe('updateAnnouncement', () => {
    it('should call service with id, dto, and tenant_id', async () => {
      const dto = { title: 'Updated Title' } as any;
      await announcementsController.updateAnnouncement(mockReq(), 'a1', dto);
      expect(mockCommunicationService.updateAnnouncement).toHaveBeenCalledWith(
        'a1',
        dto,
        'tenant-1',
        expect.any(Array),
      );
    });
  });

  describe('deleteAnnouncement', () => {
    it('should call service with id and tenant_id', async () => {
      await announcementsController.deleteAnnouncement(mockReq(), 'a1');
      expect(mockCommunicationService.deleteAnnouncement).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        expect.any(Array),
      );
    });
  });

  // ========== NOTIFICATIONS — now in CommunicationBroadcastsController ==========
  describe('getNotifications', () => {
    it('should call service with userId and tenant_id', async () => {
      const page = {
        data: [],
        meta: { total: 0, limit: 50, hasMore: false, nextCursor: null },
      };
      mockCommunicationService.getNotifications.mockResolvedValue(page);
      const result = await broadcastsController.getNotifications(mockReq());
      expect(mockCommunicationService.getNotifications).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toEqual(page);
    });
  });

  describe('markNotificationsRead', () => {
    it('should call service with ids array, userId, and tenant_id', async () => {
      const dto = { ids: ['n1', 'n2'] } as any;
      await broadcastsController.markNotificationsRead(mockReq(), dto);
      expect(
        mockCommunicationService.markNotificationsRead,
      ).toHaveBeenCalledWith(['n1', 'n2'], 'user-1', 'tenant-1');
    });
  });

  // ========== BROADCASTS — now in CommunicationBroadcastsController ==========
  describe('sendBroadcast', () => {
    it('should call service with tenant_id, sender_id, and broadcast fields', () => {
      const dto = {
        message: 'School event tomorrow',
        recipient_type: 'parents',
        filter_ids: ['c1'],
      } as any;
      broadcastsController.sendBroadcast(mockReq(), dto);
      expect(mockCommunicationService.sendBroadcast).toHaveBeenCalledWith({
        tenant_id: 'tenant-1',
        sender_id: 'user-1',
        message: 'School event tomorrow',
        recipient_type: 'parents',
        filter_ids: ['c1'],
      });
    });

    it('should handle broadcast without filter_ids', () => {
      const dto = { message: 'General notice', recipient_type: 'all' } as any;
      broadcastsController.sendBroadcast(mockReq(), dto);
      expect(mockCommunicationService.sendBroadcast).toHaveBeenCalledWith({
        tenant_id: 'tenant-1',
        sender_id: 'user-1',
        message: 'General notice',
        recipient_type: 'all',
        filter_ids: undefined,
      });
    });
  });

  describe('getBroadcasts', () => {
    it('should call service with tenant_id and the scoped actor', async () => {
      mockCommunicationService.getBroadcasts.mockResolvedValue([]);
      const result = await broadcastsController.getBroadcasts(mockReq());
      expect(mockCommunicationService.getBroadcasts).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
      expect(result).toEqual([]);
    });
  });

  describe('recipientCounts', () => {
    it('delegates to principal service with tenant_id and returns buckets', async () => {
      const buckets = {
        all: 62,
        all_parents: 30,
        all_staff: 12,
        all_students: 20,
      };
      mockPrincipalService.broadcastRecipientCounts.mockResolvedValue(buckets);
      const result = await broadcastsController.recipientCounts(mockReq());
      expect(
        mockPrincipalService.broadcastRecipientCounts,
      ).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual(buckets);
    });

    it('refuses with 403 and never calls the service when user absent', async () => {
      await expect(
        (async () => broadcastsController.recipientCounts({} as never))(),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockPrincipalService.broadcastRecipientCounts,
      ).not.toHaveBeenCalled();
    });
  });

  // ========== Fallback userId resolution ==========
  describe('userId fallback', () => {
    it('should use sub first, then userId for message operations', async () => {
      const reqWithBoth = {
        user: { tenant_id: 'tenant-1', sub: 'sub-id', userId: 'uid-id' },
      } as unknown as AuthenticatedRequest;
      await messagesReadController.getMessage(reqWithBoth, 'm1');
      expect(mockCommunicationService.getMessage).toHaveBeenCalledWith(
        'm1',
        'tenant-1',
        'sub-id',
      );
    });

    it('should fall back to userId when sub is missing for notifications', async () => {
      const req = {
        user: { tenant_id: 'tenant-1', userId: 'uid-1' },
      } as unknown as AuthenticatedRequest;
      mockCommunicationService.getNotifications.mockResolvedValue({
        data: [],
        meta: { total: 0, limit: 50, hasMore: false, nextCursor: null },
      });
      await broadcastsController.getNotifications(req);
      expect(mockCommunicationService.getNotifications).toHaveBeenCalledWith(
        'uid-1',
        'tenant-1',
      );
    });

    it('refuses with 401 and never calls the service when both sub and userId are missing', async () => {
      const req = {
        user: { tenant_id: 'tenant-1' },
      } as unknown as AuthenticatedRequest;
      await expect(
        (async () => controller.deleteMessage(req, 'm1'))(),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockCommunicationService.deleteMessage).not.toHaveBeenCalled();
    });

    it('updateMessage refuses with 403 and never calls the service for missing tenant_id', async () => {
      const req = { user: { sub: 'u1' } };
      await expect(
        (async () =>
          controller.updateMessage(
            req,
            'm1',
            Object.assign(new CommUpdateMessageDto(), { body: 'x' }),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCommunicationService.updateMessage).not.toHaveBeenCalled();
    });

    it('updateMessage falls back to userId when sub is missing', async () => {
      const req = {
        user: { tenant_id: 'tenant-1', userId: 'uid-2' },
      } as unknown as AuthenticatedRequest;
      await controller.updateMessage(req, 'm2', { body: 'y' } as any);
      expect(mockCommunicationService.updateMessage).toHaveBeenCalledWith(
        'm2',
        { body: 'y' },
        'tenant-1',
        'uid-2',
      );
    });

    it('deleteMessage refuses with 403 and never calls the service when tenant_id is missing', async () => {
      const req = { user: { sub: 'u1' } } as unknown as AuthenticatedRequest;
      await expect(
        (async () => controller.deleteMessage(req, 'm3'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCommunicationService.deleteMessage).not.toHaveBeenCalled();
    });
  });

  // ========== Error propagation ==========
  describe('error propagation', () => {
    it('should propagate errors from sendMessage', async () => {
      mockCommunicationService.sendMessage.mockRejectedValue(
        new Error('Recipient not found'),
      );
      await expect(
        controller.sendMessage(mockReq(), { recipient_id: 'r1' } as any),
      ).rejects.toThrow('Recipient not found');
    });

    it('should propagate errors from createAnnouncement', async () => {
      mockCommunicationService.createAnnouncement.mockRejectedValue(
        new Error('Validation failed'),
      );
      await expect(
        announcementsController.createAnnouncement(mockReq(), {} as any),
      ).rejects.toThrow('Validation failed');
    });

    it('should propagate errors from sendBroadcast', async () => {
      mockCommunicationService.sendBroadcast.mockRejectedValue(
        new Error('Invalid recipient type'),
      );
      await expect(
        broadcastsController.sendBroadcast(mockReq(), {
          message: 'test',
          recipient_type: 'invalid',
        } as any),
      ).rejects.toThrow('Invalid recipient type');
    });
  });

  // ========== BRANCH COVERAGE ==========
  const noTenantReq2 = () => ({ user: { sub: 'u1' } });

  describe('branch: getMessages with no tenant_id', () => {
    it('refuses with 403 and never calls the service', async () => {
      await expect(
        (async () =>
          messagesReadController.getMessages(
            noTenantReq2(),
            new CommMessagesQueryDto(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCommunicationService.getMessages).not.toHaveBeenCalled();
    });
  });

  describe('branch: getAnnouncements with no tenant_id', () => {
    it('refuses with 403 and never calls the service', async () => {
      await expect(
        (async () =>
          announcementsController.getAnnouncements(
            noTenantReq2(),
            new CommAnnouncementsQueryDto(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCommunicationService.getAnnouncements).not.toHaveBeenCalled();
    });
  });

  describe('branch: getNotifications with no tenant_id', () => {
    it('refuses with 403 and never calls the service', async () => {
      await expect(
        (async () => broadcastsController.getNotifications(noTenantReq2()))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCommunicationService.getNotifications).not.toHaveBeenCalled();
    });
  });

  describe('branch: sendBroadcast with no tenant_id', () => {
    it('refuses with 403 and never calls the service', async () => {
      await expect(
        (async () =>
          broadcastsController.sendBroadcast(
            noTenantReq2(),
            Object.assign(new CommCreateBroadcastDto(), {
              message: 'hi',
              recipient_type: 'parents',
            }),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCommunicationService.sendBroadcast).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========
  it('getMessages — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(
          messagesReadController.getMessages,
          messagesReadController,
          [{}, {}],
        ),
      ForbiddenException,
    );
  });

  it('sendMessage — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.sendMessage, controller, [{}, {}]),
      ForbiddenException,
    );
  });

  it('getMessage — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(
          messagesReadController.getMessage,
          messagesReadController,
          [{}, '00000000-0000-0000-0000-000000000001'],
        ),
      ForbiddenException,
    );
  });

  it('getAnnouncements — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(
          announcementsController.getAnnouncements,
          announcementsController,
          [{}, {}],
        ),
      ForbiddenException,
    );
  });

  it('getNotifications — user absent — refused with UnauthorizedException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(
          broadcastsController.getNotifications,
          broadcastsController,
          [{}],
        ),
      UnauthorizedException,
    );
  });

  it('sendBroadcast — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(
          broadcastsController.sendBroadcast,
          broadcastsController,
          [{}, {}],
        ),
      ForbiddenException,
    );
  });

  it('getBroadcasts — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(
          broadcastsController.getBroadcasts,
          broadcastsController,
          [{}],
        ),
      ForbiddenException,
    );
  });

  const serviceMockBags = (): Record<string, object> => ({
    mockCommunicationService,
    mockPrincipalService,
  });
  const mocksIn = (
    value: object,
    path: string,
    depth: number,
  ): [string, jest.Mock][] =>
    Object.entries(value).flatMap(([key, v]): [string, jest.Mock][] =>
      jest.isMockFunction(v)
        ? [[path + '.' + key, v]]
        : v && typeof v === 'object' && depth < 2
          ? mocksIn(v, path + '.' + key, depth + 1)
          : [],
    );
  const allServiceMocks = (): [string, jest.Mock][] =>
    Object.entries(serviceMockBags()).flatMap(([bag, value]) =>
      mocksIn(value, bag, 0),
    );
  const calledServiceMocks = (): { method: string; args: unknown[][] }[] =>
    allServiceMocks()
      .filter(([, m]) => m.mock.calls.length > 0)
      .map(([method, m]) => ({ method, args: m.mock.calls }));
  /** The malformed request is refused with `error` and no service (hence no Prisma call) runs. */
  async function expectRefusedBeforeAnyService(
    call: () => unknown,
    error: new (...args: never[]) => Error,
  ): Promise<void> {
    // An empty list would make the last line unable to fail.
    expect(allServiceMocks().length).toBeGreaterThan(0);
    allServiceMocks().forEach(([, m]) => m.mockClear());
    await expect(Promise.resolve().then(call)).rejects.toThrow(error);
    expect(calledServiceMocks()).toEqual([]);
  }
});
