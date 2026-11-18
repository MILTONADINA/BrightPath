import { CommSendPermissionGuard } from '../communication/comm-send-permission.guard';
import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { NotificationBroadcastController } from './notification-broadcast.controller';
import { NotificationService } from './notification.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import {
  CreateBulkNotificationsDto,
  NotifyGradeReleaseDto,
} from './dto/notifications.dto';
import {
  RegisterDeviceTokenDto,
  UnregisterDeviceTokenDto,
} from './dto/device-token.dto';

describe('NotificationBroadcastController', () => {
  let controller: NotificationBroadcastController;
  let notifications: {
    createBulkNotifications: jest.Mock;
    fanOutGradeRelease: jest.Mock;
    registerDeviceToken: jest.Mock;
    unregisterDeviceToken: jest.Mock;
  };

  const caller = { sub: 'caller-1', tenant_id: 'tenant-a' };
  const teacherReq = { authorizedRoles: ['teacher'] } as never;

  beforeEach(async () => {
    notifications = {
      createBulkNotifications: jest.fn(),
      fanOutGradeRelease: jest.fn(),
      registerDeviceToken: jest.fn(),
      unregisterDeviceToken: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationBroadcastController],
      providers: [{ provide: NotificationService, useValue: notifications }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CommSendPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(NotificationBroadcastController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createBulk', () => {
    // Prisma runs as service_role and bypasses RLS, so the tenant the controller
    // hands the service IS the isolation. A body-supplied tenant_id must never
    // become that argument.
    it('stamps the caller JWT tenant, ignoring a foreign tenant_id in the body', async () => {
      notifications.createBulkNotifications.mockResolvedValue(undefined);
      const dto = {
        notifications: [
          {
            tenant_id: 'tenant-b-spoofed',
            user_id: 'recipient-1',
            title: 'Hi',
            message: 'Body',
          },
        ],
      } as CreateBulkNotificationsDto;

      const result = await controller.createBulk(caller, dto);

      expect(result).toEqual({ success: true });
      expect(notifications.createBulkNotifications).toHaveBeenCalledTimes(1);
      expect(notifications.createBulkNotifications).toHaveBeenCalledWith(
        dto.notifications,
        'tenant-a',
        // SEC-F2: the human sender (JWT sub) is recorded on every row.
        'caller-1',
      );
      const tenantArg = notifications.createBulkNotifications.mock.calls[0][1];
      expect(tenantArg).not.toBe('tenant-b-spoofed');
    });

    it('rejects with ForbiddenException and sends nothing when the JWT has no tenant', async () => {
      const dto = {
        notifications: [
          {
            tenant_id: 'tenant-a',
            user_id: 'recipient-1',
            title: 'Hi',
            message: 'Body',
          },
        ],
      } as CreateBulkNotificationsDto;

      await expect(
        controller.createBulk({ sub: 'caller-1' }, dto),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        controller.createBulk({ sub: 'caller-1' }, dto),
      ).rejects.toThrow('No tenant context');
      // The rejection path must not fan anything out.
      expect(notifications.createBulkNotifications).not.toHaveBeenCalled();
    });

    it('treats an empty-string tenant as no tenant rather than a wildcard', async () => {
      await expect(
        controller.createBulk({ sub: 'caller-1', tenant_id: '' }, {
          notifications: [],
        } as unknown as CreateBulkNotificationsDto),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(notifications.createBulkNotifications).not.toHaveBeenCalled();
    });

    it('propagates a delivery failure instead of reporting success', async () => {
      notifications.createBulkNotifications.mockRejectedValue(
        new Error('delivery exploded'),
      );

      await expect(
        controller.createBulk(caller, {
          notifications: [],
        } as unknown as CreateBulkNotificationsDto),
      ).rejects.toThrow('delivery exploded');
    });
  });

  describe('notifyGradeRelease', () => {
    it('SEC-F13 forwards the caller identity and roles, never the body labels, and returns the count', async () => {
      notifications.fanOutGradeRelease.mockResolvedValue(25);
      const dto: NotifyGradeReleaseDto = {
        assessmentId: 'assessment-1',
        assessmentName: 'Mid-Term Exam',
        courseName: 'Mathematics',
        className: 'Form 3A',
      };

      const result = await controller.notifyGradeRelease(
        caller,
        teacherReq,
        dto,
      );

      expect(result).toEqual({ notifiedCount: 25 });
      // The push text is derived server-side from the assessment record; the
      // caller's labels must never reach the fan-out (SEC-F13).
      expect(notifications.fanOutGradeRelease).toHaveBeenCalledWith(
        'tenant-a',
        'assessment-1',
        { userId: 'caller-1', roles: ['teacher'] },
      );
    });

    it('reports a genuine zero fan-out as notifiedCount 0', async () => {
      notifications.fanOutGradeRelease.mockResolvedValue(0);

      const result = await controller.notifyGradeRelease(caller, teacherReq, {
        assessmentId: 'assessment-1',
        assessmentName: 'Mid-Term Exam',
        courseName: 'Mathematics',
        className: 'Form 3A',
      });

      expect(result).toEqual({ notifiedCount: 0 });
    });

    // A tenant-less JWT must never reach the service: Prisma drops a `where`
    // key whose value is undefined, which would turn the fan-out into a
    // cross-tenant blast. The controller refuses with 403 before the service.
    it('refuses with 403 and never fans out when the JWT carries no tenant', async () => {
      await expect(
        controller.notifyGradeRelease(
          { sub: 'caller-1' },
          teacherReq,
          {
            assessmentId: 'assessment-1',
            assessmentName: 'Mid-Term Exam',
            courseName: 'Mathematics',
            className: 'Form 3A',
          },
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(notifications.fanOutGradeRelease).not.toHaveBeenCalled();
    });

    it('propagates a rejected fan-out instead of returning a count', async () => {
      notifications.fanOutGradeRelease.mockRejectedValue(
        new ForbiddenException(
          'Grades for this assessment have not been released',
        ),
      );

      await expect(
        controller.notifyGradeRelease(caller, teacherReq, {
          assessmentId: 'assessment-1',
          assessmentName: 'Mid-Term Exam',
          courseName: 'Mathematics',
          className: 'Form 3A',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('device tokens', () => {
    it('registers the token against the JWT subject, not a body-supplied user', async () => {
      notifications.registerDeviceToken.mockResolvedValue(undefined);
      const dto = {
        token: 'fcm-token-1',
        platform: 'android',
      } as RegisterDeviceTokenDto;

      const result = await controller.registerDeviceToken(caller, dto);

      expect(result).toEqual({ success: true });
      expect(notifications.registerDeviceToken).toHaveBeenCalledWith(
        'caller-1',
        'fcm-token-1',
        'android',
      );
    });

    it('keeps the platform label the client sent (desktop targets included)', async () => {
      notifications.registerDeviceToken.mockResolvedValue(undefined);

      await controller.registerDeviceToken(caller, {
        token: 'fcm-token-2',
        platform: 'macos',
      } as RegisterDeviceTokenDto);

      expect(notifications.registerDeviceToken).toHaveBeenCalledWith(
        'caller-1',
        'fcm-token-2',
        'macos',
      );
    });

    it('propagates a failed registration instead of reporting success', async () => {
      notifications.registerDeviceToken.mockRejectedValue(
        new Error('fcm unavailable'),
      );

      await expect(
        controller.registerDeviceToken(caller, {
          token: 'fcm-token-3',
          platform: 'ios',
        } as RegisterDeviceTokenDto),
      ).rejects.toThrow('fcm unavailable');
    });

    it('unregisters with (userId, token) — a swapped pair would delete another device', async () => {
      notifications.unregisterDeviceToken.mockResolvedValue(undefined);
      const dto = { token: 'fcm-token-1' } as UnregisterDeviceTokenDto;

      const result = await controller.unregisterDeviceToken(caller, dto);

      expect(result).toEqual({ success: true });
      expect(notifications.unregisterDeviceToken).toHaveBeenCalledWith(
        'caller-1',
        'fcm-token-1',
      );
      expect(notifications.unregisterDeviceToken.mock.calls[0]).toHaveLength(2);
    });

    it('propagates a failed unregistration instead of reporting success', async () => {
      notifications.unregisterDeviceToken.mockRejectedValue(
        new Error('token row locked'),
      );

      await expect(
        controller.unregisterDeviceToken(caller, {
          token: 'fcm-token-1',
        } as UnregisterDeviceTokenDto),
      ).rejects.toThrow('token row locked');
    });
  });

  // Route authorisation is metadata, so a decorator deleted in a refactor fails
  // silently at runtime. Pin the wire-level role strings the RolesGuard compares.
  describe('route authorisation metadata', () => {
    const rolesOf = (handler: (...args: never[]) => unknown) =>
      Reflect.getMetadata(ROLES_KEY, handler) as string[] | undefined;
    const skipRolesOf = (handler: (...args: never[]) => unknown) =>
      Reflect.getMetadata(SKIP_ROLES_KEY, handler) as boolean | undefined;

    it('restricts bulk broadcast to admin and principal', () => {
      expect(
        rolesOf(NotificationBroadcastController.prototype.createBulk),
      ).toEqual(['admin', 'principal']);
    });

    it('allows grade-release fan-out for admin, principal, teacher and hod only', () => {
      expect(
        rolesOf(NotificationBroadcastController.prototype.notifyGradeRelease),
      ).toEqual(['admin', 'principal', 'teacher', 'hod']);
    });

    it('lets any authenticated user manage their own device tokens', () => {
      for (const handler of [
        NotificationBroadcastController.prototype.registerDeviceToken,
        NotificationBroadcastController.prototype.unregisterDeviceToken,
      ]) {
        expect(skipRolesOf(handler)).toBe(true);
        expect(rolesOf(handler)).toBeUndefined();
      }
    });

    it('never marks the broadcast routes as role-skipping', () => {
      expect(
        skipRolesOf(NotificationBroadcastController.prototype.createBulk),
      ).toBeUndefined();
      expect(
        skipRolesOf(
          NotificationBroadcastController.prototype.notifyGradeRelease,
        ),
      ).toBeUndefined();
    });

    it('still requires authentication on every route via class-level guards', () => {
      const guards =
        (Reflect.getMetadata(
          GUARDS_METADATA,
          NotificationBroadcastController,
        ) as Array<{ name?: string }> | undefined) ?? [];

      expect(guards.map((guard) => guard.name)).toEqual([
        'SupabaseGuard',
        'RolesGuard',
      ]);
    });
  });
});
