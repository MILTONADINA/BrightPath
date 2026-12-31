import { CommSendPermissionGuard } from '../communication/comm-send-permission.guard';
import { Test, TestingModule } from '@nestjs/testing';
import { ValidationPipe, BadRequestException } from '@nestjs/common';
import { NotificationInboxQueryDto } from './dto/notification-inbox-query.dto';
import { NotificationRecordsService } from './notification-records.service';
import { NotificationController } from './notification.controller';
import { NotificationBroadcastController } from './notification-broadcast.controller';
import { NotificationPreferencesController } from './notification-preferences.controller';
import { NotificationService } from './notification.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { expectRefusal, fixture } from '../auth/refusal-proof.spec-helper';
import { ForbiddenException } from '@nestjs/common';
import { emptyCursorPage } from '../common/keyset-pagination.helper';

describe('NotificationController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: NotificationController &
    NotificationBroadcastController &
    NotificationPreferencesController;
  let service: typeof mockService;

  const mockService = {
    getPreferences: jest.fn(),
    updatePreferences: jest.fn(),
    getUnreadCount: jest.fn(),
    getUserNotifications: jest.fn(),
    markAsRead: jest.fn(),
    markAllAsRead: jest.fn(),
    deleteAllRead: jest.fn(),
    deleteNotification: jest.fn(),
    createBulkNotifications: jest.fn(),
    fanOutGradeRelease: jest.fn(),
    registerDeviceToken: jest.fn(),
    unregisterDeviceToken: jest.fn(),
  };

  const user = { sub: 'u1', tenant_id: 't1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        NotificationController,
        NotificationBroadcastController,
        NotificationPreferencesController,
      ],
      providers: [
        { provide: NotificationService, useValue: mockService },
        { provide: NotificationRecordsService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CommSendPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const _baseCtrl = module.get<NotificationController>(
      NotificationController,
    );
    const _bcastCtrl = module.get<NotificationBroadcastController>(
      NotificationBroadcastController,
    );
    const _prefsCtrl = module.get<NotificationPreferencesController>(
      NotificationPreferencesController,
    );
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _bcastCtrl,
      _prefsCtrl,
    ) as any;
    for (const ctrl of [_baseCtrl, _bcastCtrl, _prefsCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  describe('preferences', () => {
    it('should get preferences', async () => {
      service.getPreferences.mockResolvedValue({ email: true });
      expect(await controller.getMyPreferences(user)).toEqual({ email: true });
    });

    it('should update preferences', async () => {
      service.updatePreferences.mockResolvedValue({ updated: true });
      expect(await controller.updateMyPreferences(user, {} as any)).toEqual({
        updated: true,
      });
    });
  });

  describe('notifications', () => {
    it('should get unread count', async () => {
      service.getUnreadCount.mockResolvedValue(5);
      expect(await controller.getUnreadCount(user)).toEqual({ count: 5 });
    });

    it('should mark as read', async () => {
      service.markAsRead.mockResolvedValue(true);
      expect(await controller.markAsRead('n1', user)).toEqual({
        success: true,
        read: true,
      });
      expect(service.markAsRead).toHaveBeenCalledWith('n1', 'u1', 't1');
    });

    it('should not claim read when nothing was marked', async () => {
      service.markAsRead.mockResolvedValue(undefined);
      expect(await controller.markAsRead('n1', user)).toEqual({
        success: true,
        read: false,
      });
    });

    it('should mark all as read', async () => {
      service.markAllAsRead.mockResolvedValue(undefined);
      expect(await controller.markAllAsRead(user)).toEqual({ success: true });
    });

    it("should delete only the current user's read notifications", async () => {
      service.deleteAllRead.mockResolvedValue(undefined);
      expect(await controller.deleteAllRead(user)).toEqual({ success: true });
      expect(service.deleteAllRead).toHaveBeenCalledWith('u1', 't1');
    });
  });

  describe('device tokens', () => {
    it('should register device token', async () => {
      service.registerDeviceToken.mockResolvedValue(undefined);
      const result = await controller.registerDeviceToken(user, {
        token: 'tk',
        platform: 'android',
      } as any);
      expect(result).toEqual({ success: true });
    });
  });

  describe('deleteNotification', () => {
    it('should delete notification and return success', async () => {
      service.deleteNotification.mockResolvedValue(undefined);
      const result = await controller.deleteNotification('n1', user);
      expect(result).toEqual({ success: true });
      expect(service.deleteNotification).toHaveBeenCalledWith('n1', 'u1', 't1');
    });
  });

  describe('getNotifications', () => {
    it('should pass limit and unreadOnly from a single query DTO', async () => {
      service.getUserNotifications.mockResolvedValue(emptyCursorPage(10));
      const query = { limit: 10, unreadOnly: 'true' };
      await controller.getNotifications(user, query as any);
      expect(service.getUserNotifications).toHaveBeenCalledWith(
        'u1',
        't1',
        expect.objectContaining({ limit: 10, unreadOnly: true }),
      );
    });

    it('should default limit to 25 and unreadOnly to false', async () => {
      service.getUserNotifications.mockResolvedValue(emptyCursorPage(25));
      await controller.getNotifications(user, {} as any);
      expect(service.getUserNotifications).toHaveBeenCalledWith('u1', 't1', {
        limit: 25,
        unreadOnly: false,
      });
    });
  });

  // Mirrors the global ValidationPipe (app-setup.ts): a single @Query() DTO must
  // whitelist BOTH unreadOnly and pagination params so ?unreadOnly=true does not
  // 400 under forbidNonWhitelisted (regression guard for the two-DTO anti-pattern).
  describe('NotificationInboxQueryDto validation', () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const meta = {
      type: 'query' as const,
      metatype: NotificationInboxQueryDto,
      data: '',
    };

    it('accepts ?unreadOnly=true (does not 400)', async () => {
      const out = await pipe.transform({ unreadOnly: 'true' }, meta);
      expect(out.unreadOnly).toBe('true');
    });

    it('accepts unreadOnly together with pagination params', async () => {
      const out = await pipe.transform(
        { unreadOnly: 'true', limit: '50', after: 'cursor' },
        meta,
      );
      expect(out.unreadOnly).toBe('true');
      expect(out.limit).toBe(50);
      expect(out.after).toBe('cursor');
    });

    it('rejects limit above the 100 cap', async () => {
      await expect(
        pipe.transform({ limit: '101' }, meta),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('createBulk', () => {
    it('should send bulk notifications', async () => {
      service.createBulkNotifications.mockResolvedValue(undefined);
      const dto = {
        notifications: [
          { tenant_id: 't1', user_id: 'u2', title: 'Hi', message: 'Test' },
        ],
      };
      expect(await controller.createBulk(user, dto)).toEqual({ success: true });
    });
  });

  describe('notifyGradeRelease', () => {
    it('should fan out grade release', async () => {
      service.fanOutGradeRelease.mockResolvedValue(25);
      const dto = {
        assessmentId: 'a1',
        assessmentName: 'Mid-Term',
        courseName: 'Math',
        className: 'F3A',
      };
      expect(
        await controller.notifyGradeRelease(
          user,
          { authorizedRoles: ['teacher'] } as never,
          dto,
        ),
      ).toEqual({
        notifiedCount: 25,
      });
    });
  });

  describe('unregisterDeviceToken', () => {
    it('should unregister device token', async () => {
      service.unregisterDeviceToken.mockResolvedValue(undefined);
      expect(
        await controller.unregisterDeviceToken(user, { token: 'tk' }),
      ).toEqual({ success: true });
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  // Preferences and device tokens are self-service, user-keyed routes: the
  // controller forwards the guard-supplied identity verbatim (the preference
  // service resolves tenant ownership itself; the device-token service
  // derives the tenant from the profile). No value is substituted.
  it('getMyPreferences — falsy tenant/sub', async () => {
    service.getPreferences.mockResolvedValue({ email: true });
    await expect(
      controller.getMyPreferences({ sub: '', tenant_id: '' }),
    ).resolves.toEqual({
      email: true,
    });
    expect(service.getPreferences).toHaveBeenCalledTimes(1);
    expect(service.getPreferences).toHaveBeenCalledWith('', '');
  });

  it('updateMyPreferences — falsy tenant/sub', async () => {
    service.updatePreferences.mockResolvedValue({ updated: true });
    await expect(
      controller.updateMyPreferences(
        { sub: '', tenant_id: '' },
        { sms_enabled: true },
      ),
    ).resolves.toEqual({ updated: true });
    expect(service.updatePreferences).toHaveBeenCalledWith(
      '',
      { sms_enabled: true },
      '',
    );
  });

  it('getUnreadCount — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockService },
      () =>
        controller.getUnreadCount(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getNotifications — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockService },
      () =>
        controller.getNotifications(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('markAsRead — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockService },
      () =>
        controller.markAsRead(
          '00000000-0000-0000-0000-000000000001',
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('markAllAsRead — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockService },
      () =>
        controller.markAllAsRead(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('deleteNotification — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockService },
      () =>
        controller.deleteNotification(
          '00000000-0000-0000-0000-000000000001',
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('notifyGradeRelease — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockService },
      () =>
        controller.notifyGradeRelease(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('registerDeviceToken — falsy tenant/sub', async () => {
    service.registerDeviceToken.mockResolvedValue(undefined);
    await expect(
      controller.registerDeviceToken(
        { sub: '', tenant_id: '' },
        {
          token: 'tk',
          platform: 'android',
        },
      ),
    ).resolves.toEqual({ success: true });
    expect(service.registerDeviceToken).toHaveBeenCalledWith(
      '',
      'tk',
      'android',
    );
  });

  it('unregisterDeviceToken — falsy tenant/sub', async () => {
    service.unregisterDeviceToken.mockResolvedValue(undefined);
    await expect(
      controller.unregisterDeviceToken(
        { sub: '', tenant_id: '' },
        { token: 'tk' },
      ),
    ).resolves.toEqual({ success: true });
    expect(service.unregisterDeviceToken).toHaveBeenCalledWith('', 'tk');
  });
});
