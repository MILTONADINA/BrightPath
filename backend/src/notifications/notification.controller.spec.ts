import { Test, TestingModule } from '@nestjs/testing';
import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('NotificationController', () => {
  let controller: NotificationController;
  let service: typeof mockService;

  const mockService = {
    getPreferences: jest.fn(),
    updatePreferences: jest.fn(),
    getUnreadCount: jest.fn(),
    getUserNotifications: jest.fn(),
    markAsRead: jest.fn(),
    markAllAsRead: jest.fn(),
    deleteNotification: jest.fn(),
    createBulkNotifications: jest.fn(),
    fanOutGradeRelease: jest.fn(),
    registerDeviceToken: jest.fn(),
    unregisterDeviceToken: jest.fn(),
  };

  const user = { sub: 'u1', tenant_id: 't1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationController],
      providers: [{ provide: NotificationService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<NotificationController>(NotificationController);
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('preferences', () => {
    it('should get preferences', async () => {
      service.getPreferences.mockResolvedValue({ email: true });
      expect(await controller.getMyPreferences(user)).toEqual({ email: true });
    });

    it('should update preferences', async () => {
      service.updatePreferences.mockResolvedValue({ updated: true });
      expect(await controller.updateMyPreferences(user, {} as any)).toEqual({ updated: true });
    });
  });

  describe('notifications', () => {
    it('should get unread count', async () => {
      service.getUnreadCount.mockResolvedValue(5);
      expect(await controller.getUnreadCount(user)).toEqual({ count: 5 });
    });

    it('should mark as read', async () => {
      service.markAsRead.mockResolvedValue(undefined);
      expect(await controller.markAsRead('n1', user)).toEqual({ success: true });
    });

    it('should mark all as read', async () => {
      service.markAllAsRead.mockResolvedValue(undefined);
      expect(await controller.markAllAsRead(user)).toEqual({ success: true });
    });
  });

  describe('device tokens', () => {
    it('should register device token', async () => {
      service.registerDeviceToken.mockResolvedValue(undefined);
      const result = await controller.registerDeviceToken(user, { token: 'tk', platform: 'android' } as any);
      expect(result).toEqual({ success: true });
    });
  });
});
