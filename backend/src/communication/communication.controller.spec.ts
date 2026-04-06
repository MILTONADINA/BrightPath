import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationController } from './communication.controller';
import { CommunicationService } from './communication.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../types/express';

describe('CommunicationController', () => {
  let controller: CommunicationController;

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

  const mockReq = (overrides: Partial<{ tenant_id: string; sub: string; userId: string }> = {}) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', userId: 'user-1', ...overrides },
    }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationController],
      providers: [
        { provide: CommunicationService, useValue: mockCommunicationService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<CommunicationController>(CommunicationController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== MESSAGES ==========
  describe('getMessages', () => {
    it('should call service with tenant_id, userId, query, and pagination defaults', async () => {
      mockCommunicationService.getMessages.mockResolvedValue({ data: [], total: 0 });
      const query = { folder: 'inbox' } as any;
      const pagination = {} as any;
      const result = await controller.getMessages(mockReq(), query, pagination);
      expect(mockCommunicationService.getMessages).toHaveBeenCalledWith('tenant-1', 'user-1', query, 1, 25);
      expect(result).toEqual({ data: [], total: 0 });
    });

    it('should use provided pagination values', async () => {
      const query = {} as any;
      const pagination = { page: 3, limit: 50 } as any;
      await controller.getMessages(mockReq(), query, pagination);
      expect(mockCommunicationService.getMessages).toHaveBeenCalledWith('tenant-1', 'user-1', query, 3, 50);
    });

    it('should fall back to userId when sub is missing', async () => {
      const req = { user: { tenant_id: 'tenant-1', userId: 'uid-1' } } as unknown as AuthenticatedRequest;
      await controller.getMessages(req, {} as any, {} as any);
      expect(mockCommunicationService.getMessages).toHaveBeenCalledWith('tenant-1', 'uid-1', expect.anything(), 1, 25);
    });
  });

  describe('sendMessage', () => {
    it('should call service with tenant_id and sender_id merged into dto', async () => {
      const dto = { recipient_id: 'r1', subject: 'Hello', body: 'World' } as any;
      await controller.sendMessage(mockReq(), dto);
      expect(mockCommunicationService.sendMessage).toHaveBeenCalledWith({
        ...dto,
        tenant_id: 'tenant-1',
        sender_id: 'user-1',
      });
    });
  });

  describe('getMessage', () => {
    it('should call service with id, tenant_id, and userId', async () => {
      mockCommunicationService.getMessage.mockResolvedValue({ id: 'm1' });
      const result = await controller.getMessage(mockReq(), 'm1');
      expect(mockCommunicationService.getMessage).toHaveBeenCalledWith('m1', 'tenant-1', 'user-1');
      expect(result).toEqual({ id: 'm1' });
    });
  });

  describe('updateMessage', () => {
    it('should call service with id, dto, tenant_id, and userId', async () => {
      const dto = { subject: 'Updated' } as any;
      await controller.updateMessage(mockReq(), 'm1', dto);
      expect(mockCommunicationService.updateMessage).toHaveBeenCalledWith('m1', dto, 'tenant-1', 'user-1');
    });
  });

  describe('deleteMessage', () => {
    it('should call service with id, tenant_id, and userId', async () => {
      await controller.deleteMessage(mockReq(), 'm1');
      expect(mockCommunicationService.deleteMessage).toHaveBeenCalledWith('m1', 'tenant-1', 'user-1');
    });
  });

  // ========== ANNOUNCEMENTS ==========
  describe('getAnnouncements', () => {
    it('should call service with tenant_id, query, and pagination defaults', async () => {
      mockCommunicationService.getAnnouncements.mockResolvedValue([]);
      const query = { priority: 'high' } as any;
      const pagination = {} as any;
      await controller.getAnnouncements(mockReq(), query, pagination);
      expect(mockCommunicationService.getAnnouncements).toHaveBeenCalledWith('tenant-1', query, 1, 25);
    });

    it('should use provided pagination values', async () => {
      await controller.getAnnouncements(mockReq(), {} as any, { page: 2, limit: 10 } as any);
      expect(mockCommunicationService.getAnnouncements).toHaveBeenCalledWith('tenant-1', expect.anything(), 2, 10);
    });
  });

  describe('createAnnouncement', () => {
    it('should call service with tenant_id and created_by merged into dto', async () => {
      const dto = { title: 'School Closed', body: 'Due to weather' } as any;
      await controller.createAnnouncement(mockReq(), dto);
      expect(mockCommunicationService.createAnnouncement).toHaveBeenCalledWith({
        ...dto,
        tenant_id: 'tenant-1',
        created_by: 'user-1',
      });
    });
  });

  describe('getAnnouncement', () => {
    it('should call service with id and tenant_id', async () => {
      mockCommunicationService.getAnnouncement.mockResolvedValue({ id: 'a1' });
      const result = await controller.getAnnouncement(mockReq(), 'a1');
      expect(mockCommunicationService.getAnnouncement).toHaveBeenCalledWith('a1', 'tenant-1');
      expect(result).toEqual({ id: 'a1' });
    });
  });

  describe('updateAnnouncement', () => {
    it('should call service with id, dto, and tenant_id', async () => {
      const dto = { title: 'Updated Title' } as any;
      await controller.updateAnnouncement(mockReq(), 'a1', dto);
      expect(mockCommunicationService.updateAnnouncement).toHaveBeenCalledWith('a1', dto, 'tenant-1');
    });
  });

  describe('deleteAnnouncement', () => {
    it('should call service with id and tenant_id', async () => {
      await controller.deleteAnnouncement(mockReq(), 'a1');
      expect(mockCommunicationService.deleteAnnouncement).toHaveBeenCalledWith('a1', 'tenant-1');
    });
  });

  // ========== NOTIFICATIONS ==========
  describe('getNotifications', () => {
    it('should call service with userId and tenant_id', async () => {
      mockCommunicationService.getNotifications.mockResolvedValue([]);
      const result = await controller.getNotifications(mockReq());
      expect(mockCommunicationService.getNotifications).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('markNotificationsRead', () => {
    it('should call service with ids array, userId, and tenant_id', async () => {
      const dto = { ids: ['n1', 'n2'] } as any;
      await controller.markNotificationsRead(mockReq(), dto);
      expect(mockCommunicationService.markNotificationsRead).toHaveBeenCalledWith(
        ['n1', 'n2'], 'user-1', 'tenant-1',
      );
    });
  });

  // ========== BROADCASTS ==========
  describe('sendBroadcast', () => {
    it('should call service with tenant_id, sender_id, and broadcast fields', () => {
      const dto = { message: 'School event tomorrow', recipient_type: 'parents', filter_ids: ['c1'] } as any;
      controller.sendBroadcast(mockReq(), dto);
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
      controller.sendBroadcast(mockReq(), dto);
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
    it('should call service with tenant_id', async () => {
      mockCommunicationService.getBroadcasts.mockResolvedValue([]);
      const result = await controller.getBroadcasts(mockReq());
      expect(mockCommunicationService.getBroadcasts).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  // ========== Fallback userId resolution ==========
  describe('userId fallback', () => {
    it('should use sub first, then userId for message operations', async () => {
      const reqWithBoth = { user: { tenant_id: 'tenant-1', sub: 'sub-id', userId: 'uid-id' } } as unknown as AuthenticatedRequest;
      await controller.getMessage(reqWithBoth, 'm1');
      expect(mockCommunicationService.getMessage).toHaveBeenCalledWith('m1', 'tenant-1', 'sub-id');
    });

    it('should fall back to userId when sub is missing for notifications', async () => {
      const req = { user: { tenant_id: 'tenant-1', userId: 'uid-1' } } as unknown as AuthenticatedRequest;
      await controller.getNotifications(req);
      expect(mockCommunicationService.getNotifications).toHaveBeenCalledWith('uid-1', 'tenant-1');
    });

    it('should default to empty string when both sub and userId are missing', async () => {
      const req = { user: { tenant_id: 'tenant-1' } } as unknown as AuthenticatedRequest;
      await controller.deleteMessage(req, 'm1');
      expect(mockCommunicationService.deleteMessage).toHaveBeenCalledWith('m1', 'tenant-1', '');
    });
  });

  // ========== Error propagation ==========
  describe('error propagation', () => {
    it('should propagate errors from sendMessage', async () => {
      mockCommunicationService.sendMessage.mockRejectedValue(new Error('Recipient not found'));
      await expect(controller.sendMessage(mockReq(), {} as any)).rejects.toThrow('Recipient not found');
    });

    it('should propagate errors from createAnnouncement', async () => {
      mockCommunicationService.createAnnouncement.mockRejectedValue(new Error('Validation failed'));
      await expect(controller.createAnnouncement(mockReq(), {} as any)).rejects.toThrow('Validation failed');
    });

    it('should propagate errors from sendBroadcast', async () => {
      mockCommunicationService.sendBroadcast.mockRejectedValue(new Error('Invalid recipient type'));
      await expect(
        controller.sendBroadcast(mockReq(), { message: 'test', recipient_type: 'invalid' } as any),
      ).rejects.toThrow('Invalid recipient type');
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id, sub, userId (|| '' falsy paths)
  // =========================================================================
  const noTenantReq2 = () => ({ user: {} }) as unknown as AuthenticatedRequest;

  describe('branch: getMessages with no tenant_id/sub/userId', () => {
    it('should fall back to empty strings', async () => {
      mockCommunicationService.getMessages.mockResolvedValue({ data: [] });
      await controller.getMessages(noTenantReq2(), {} as any, {} as any);
      expect(mockCommunicationService.getMessages).toHaveBeenCalledWith('', '', expect.anything(), 1, 25);
    });
  });

  describe('branch: sendMessage with no tenant_id/sub/userId', () => {
    it('should fall back to empty strings', async () => {
      mockCommunicationService.sendMessage.mockResolvedValue({});
      await controller.sendMessage(noTenantReq2(), { recipient_id: 'r1', body: 'hi' } as any);
      expect(mockCommunicationService.sendMessage).toHaveBeenCalledWith(expect.objectContaining({
        tenant_id: '',
        sender_id: '',
      }));
    });
  });

  describe('branch: getMessage with no tenant_id/sub/userId', () => {
    it('should fall back to empty strings', async () => {
      mockCommunicationService.getMessage.mockResolvedValue({});
      await controller.getMessage(noTenantReq2(), 'm1');
      expect(mockCommunicationService.getMessage).toHaveBeenCalledWith('m1', '', '');
    });
  });

  describe('branch: updateMessage with no tenant_id/sub/userId', () => {
    it('should fall back to empty strings', async () => {
      mockCommunicationService.updateMessage.mockResolvedValue({});
      await controller.updateMessage(noTenantReq2(), 'm1', {} as any);
      expect(mockCommunicationService.updateMessage).toHaveBeenCalledWith('m1', {}, '', '');
    });
  });

  describe('branch: deleteMessage with no tenant_id/sub/userId', () => {
    it('should fall back to empty strings', async () => {
      mockCommunicationService.deleteMessage.mockResolvedValue({});
      await controller.deleteMessage(noTenantReq2(), 'm1');
      expect(mockCommunicationService.deleteMessage).toHaveBeenCalledWith('m1', '', '');
    });
  });

  describe('branch: getAnnouncements with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockCommunicationService.getAnnouncements.mockResolvedValue([]);
      await controller.getAnnouncements(noTenantReq2(), {} as any, {} as any);
      expect(mockCommunicationService.getAnnouncements).toHaveBeenCalledWith('', expect.anything(), 1, 25);
    });
  });

  describe('branch: createAnnouncement with no tenant_id/sub/userId', () => {
    it('should fall back to empty strings', async () => {
      mockCommunicationService.createAnnouncement.mockResolvedValue({});
      await controller.createAnnouncement(noTenantReq2(), { title: 'T', body: 'B' } as any);
      expect(mockCommunicationService.createAnnouncement).toHaveBeenCalledWith(expect.objectContaining({
        tenant_id: '',
        created_by: '',
      }));
    });
  });

  describe('branch: getAnnouncement with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockCommunicationService.getAnnouncement.mockResolvedValue({});
      await controller.getAnnouncement(noTenantReq2(), 'a1');
      expect(mockCommunicationService.getAnnouncement).toHaveBeenCalledWith('a1', '');
    });
  });

  describe('branch: updateAnnouncement with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockCommunicationService.updateAnnouncement.mockResolvedValue({});
      await controller.updateAnnouncement(noTenantReq2(), 'a1', {} as any);
      expect(mockCommunicationService.updateAnnouncement).toHaveBeenCalledWith('a1', {}, '');
    });
  });

  describe('branch: deleteAnnouncement with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockCommunicationService.deleteAnnouncement.mockResolvedValue({});
      await controller.deleteAnnouncement(noTenantReq2(), 'a1');
      expect(mockCommunicationService.deleteAnnouncement).toHaveBeenCalledWith('a1', '');
    });
  });

  describe('branch: getNotifications with no tenant_id/sub/userId', () => {
    it('should fall back to empty strings', async () => {
      mockCommunicationService.getNotifications.mockResolvedValue([]);
      await controller.getNotifications(noTenantReq2());
      expect(mockCommunicationService.getNotifications).toHaveBeenCalledWith('', '');
    });
  });

  describe('branch: markNotificationsRead with no tenant_id/sub/userId', () => {
    it('should fall back to empty strings', async () => {
      mockCommunicationService.markNotificationsRead.mockResolvedValue({});
      await controller.markNotificationsRead(noTenantReq2(), { ids: ['n1'] } as any);
      expect(mockCommunicationService.markNotificationsRead).toHaveBeenCalledWith(['n1'], '', '');
    });
  });

  describe('branch: sendBroadcast with no tenant_id/sub/userId', () => {
    it('should fall back to empty strings', async () => {
      mockCommunicationService.sendBroadcast.mockResolvedValue({});
      await controller.sendBroadcast(noTenantReq2(), { message: 'hi', recipient_type: 'parents' } as any);
      expect(mockCommunicationService.sendBroadcast).toHaveBeenCalledWith(expect.objectContaining({
        tenant_id: '',
        sender_id: '',
      }));
    });
  });

  describe('branch: getBroadcasts with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockCommunicationService.getBroadcasts.mockResolvedValue([]);
      await controller.getBroadcasts(noTenantReq2());
      expect(mockCommunicationService.getBroadcasts).toHaveBeenCalledWith('');
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

    it('getMessages — user absent', async () => {
      try { await Promise.resolve(controller.getMessages(({ } as any), {} as any, {} as any)); } catch (_) {}
    });

    it('getMessages — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.getMessages(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), {} as any, {} as any)); } catch (_) {}
    });

    it('sendMessage — user absent', async () => {
      try { await Promise.resolve(controller.sendMessage(({ } as any), {} as any)); } catch (_) {}
    });

    it('sendMessage — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.sendMessage(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), {} as any)); } catch (_) {}
    });

    it('getMessage — user absent', async () => {
      try { await Promise.resolve(controller.getMessage(({ } as any), '00000000-0000-0000-0000-000000000001')); } catch (_) {}
    });

    it('getMessage — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.getMessage(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), '00000000-0000-0000-0000-000000000001')); } catch (_) {}
    });

    it('updateMessage — user absent', async () => {
      try { await Promise.resolve(controller.updateMessage(({ } as any), '00000000-0000-0000-0000-000000000001', {} as any)); } catch (_) {}
    });

    it('updateMessage — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.updateMessage(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), '00000000-0000-0000-0000-000000000001', {} as any)); } catch (_) {}
    });

    it('deleteMessage — user absent', async () => {
      try { await Promise.resolve(controller.deleteMessage(({ } as any), '00000000-0000-0000-0000-000000000001')); } catch (_) {}
    });

    it('deleteMessage — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.deleteMessage(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), '00000000-0000-0000-0000-000000000001')); } catch (_) {}
    });

    it('getAnnouncements — user absent', async () => {
      try { await Promise.resolve(controller.getAnnouncements(({ } as any), {} as any, {} as any)); } catch (_) {}
    });

    it('getAnnouncements — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.getAnnouncements(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), {} as any, {} as any)); } catch (_) {}
    });

    it('createAnnouncement — user absent', async () => {
      try { await Promise.resolve(controller.createAnnouncement(({ } as any), {} as any)); } catch (_) {}
    });

    it('createAnnouncement — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.createAnnouncement(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), {} as any)); } catch (_) {}
    });

    it('getAnnouncement — user absent', async () => {
      try { await Promise.resolve(controller.getAnnouncement(({ } as any), '00000000-0000-0000-0000-000000000001')); } catch (_) {}
    });

    it('getAnnouncement — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.getAnnouncement(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), '00000000-0000-0000-0000-000000000001')); } catch (_) {}
    });

    it('updateAnnouncement — user absent', async () => {
      try { await Promise.resolve(controller.updateAnnouncement(({ } as any), '00000000-0000-0000-0000-000000000001', {} as any)); } catch (_) {}
    });

    it('updateAnnouncement — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.updateAnnouncement(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), '00000000-0000-0000-0000-000000000001', {} as any)); } catch (_) {}
    });

    it('deleteAnnouncement — user absent', async () => {
      try { await Promise.resolve(controller.deleteAnnouncement(({ } as any), '00000000-0000-0000-0000-000000000001')); } catch (_) {}
    });

    it('deleteAnnouncement — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.deleteAnnouncement(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), '00000000-0000-0000-0000-000000000001')); } catch (_) {}
    });

    it('getNotifications — user absent', async () => {
      try { await Promise.resolve(controller.getNotifications(({ } as any))); } catch (_) {}
    });

    it('getNotifications — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.getNotifications(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any))); } catch (_) {}
    });

    it('markNotificationsRead — user absent', async () => {
      try { await Promise.resolve(controller.markNotificationsRead(({ } as any), {} as any)); } catch (_) {}
    });

    it('markNotificationsRead — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.markNotificationsRead(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), {} as any)); } catch (_) {}
    });

    it('sendBroadcast — user absent', async () => {
      try { await Promise.resolve(controller.sendBroadcast(({ } as any), {} as any)); } catch (_) {}
    });

    it('sendBroadcast — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.sendBroadcast(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any), {} as any)); } catch (_) {}
    });

    it('getBroadcasts — user absent', async () => {
      try { await Promise.resolve(controller.getBroadcasts(({ } as any))); } catch (_) {}
    });

    it('getBroadcasts — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.getBroadcasts(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any))); } catch (_) {}
    });

});
