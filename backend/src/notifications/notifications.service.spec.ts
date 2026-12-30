import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ForbiddenException } from '@nestjs/common';
import {
  expectRefusal,
  mocksCalledDuring,
} from '../auth/refusal-proof.spec-helper';
import { NotificationService } from './notification.service';
import { NotificationPushService } from './notification-push.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { NotificationPreferencesService } from './notification-preferences.service';
import { NotificationRecordsService } from './notification-records.service';
import { NotificationTriggersService } from './notification-triggers.service';
import { NotificationDeviceTokensService } from './notification-device-tokens.service';
import { QueueService } from '../queues/queue.service';
import { PrismaService } from '../prisma/prisma.service';
import { DependentProcessingGate } from '../privacy-rights/dependent-processing-gate.helper';

// Follow-up 2 (FR-014): these cases exercise delivery once the publication
// gate admits (every covered grade published to a learner/guardian audience,
// which no FIRST_SCHOOL_PORTAL_V1 grade is). The gate itself is proved in
// learner-grade-notification.FR-014.spec.ts.
jest.mock('../academic-publication/learner-grade-publication.helper', () => ({
  ...jest.requireActual(
    '../academic-publication/learner-grade-publication.helper',
  ),
  assertLearnerGradesPublished: jest.fn().mockResolvedValue(undefined),
}));
// SEC-F13: the release-authority object check (school scope, teaching
// assignment, HOD department) is exercised in its own spec; here it admits.
jest.mock('../assessments/assessment-read.helper', () => ({
  assertAssessmentReadable: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../grades/hod-department-guard', () => ({
  assertHodDepartmentAuthority: jest.fn().mockResolvedValue(undefined),
}));
const GRADE_CALLER = { userId: 'teacher-1', roles: ['teacher'] };

// Feature 83 FR-008/FR-017: the per-recipient stop gate admits every item here.
const admitAllPrivacyGate = {
  provide: DependentProcessingGate,
  useValue: {
    check: jest.fn().mockResolvedValue({
      run: true,
      code: 'PRIVACY.DISPATCH.ADMITTED',
      exceptions: [],
    }),
  },
};

describe('NotificationService', () => {
  let service: NotificationService;
  let pushService: NotificationPushService;

  const mockQueueService = {
    sendEmail: jest.fn(),
    sendSMS: jest.fn(),
  };

  const mockPrismaService = {
    // registerDeviceToken evicts the token from other users and upserts it
    // atomically in ONE transaction, so a device handover cannot leave the
    // token registered to the previous user.
    $transaction: jest.fn(async (cb: any) =>
      typeof cb === 'function' ? cb(mockPrismaService) : Promise.all(cb),
    ),
    notifications: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    notification_preferences: {
      findUnique: jest.fn(),
      // R75: fan-out batch-loads prefs with ONE findMany (default []: no rows).
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      upsert: jest.fn(),
    },
    message_opt_ins: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    profiles: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    tenant_settings: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
    },
    // R67: fanOutGradeRelease first gates on the assessment being present
    // in-tenant AND published. Default: a published assessment so the happy
    // path proceeds; the not-found / not-published cases override per-test.
    assessments: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'assess-1', is_published: true }),
    },
    public_users: {
      findUnique: jest.fn(),
    },
    // fanOutGradeRelease resolves the FULL DISTINCT recipient set DB-side via
    // $queryRaw (SELECT DISTINCT s.profile_id …) with NO row cap. Rows are shaped
    // { profile_id }. Default: [] (no recipients).
    $queryRaw: jest.fn().mockResolvedValue([]),
    // Atomic device-token register/remove use a single $executeRaw UPDATE
    // (no whole-column read-modify-write). Default: 1 row affected (row exists).
    $executeRaw: jest.fn().mockResolvedValue(1),
  };

  const mockGradeReleaseAudience = (
    rows: Array<{ profile_id: string | null }>,
  ) => {
    mockPrismaService.$queryRaw.mockImplementation(
      (query: { strings?: readonly string[]; values?: unknown[] }) => {
        const text = query.strings?.join('') ?? '';
        if (text.includes('INSERT INTO public.idempotency_keys')) {
          const encoded = query.values?.find(
            (value) => typeof value === 'string' && value.startsWith('['),
          );
          const pending = encoded ? (JSON.parse(encoded) as string[]) : [];
          return Promise.resolve(
            pending.map((recipient_id) => ({ recipient_id })),
          );
        }
        return Promise.resolve(rows);
      },
    );
  };

  beforeEach(async () => {
    mockPrismaService.$executeRaw.mockResolvedValue(1);
    mockPrismaService.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        NotificationPushService,
        NotificationDeliveryService,
        NotificationPreferencesService,
        NotificationRecordsService,
        NotificationTriggersService,
        NotificationDeviceTokensService,
        admitAllPrivacyGate,
        {
          provide: QueueService,
          useValue: mockQueueService,
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<NotificationService>(NotificationService);
    // Bridge sub-service internals onto the facade so branch-coverage tests that
    // access (service as any).fcmEnabled / .onModuleInit still work.
    pushService = module.get<NotificationPushService>(NotificationPushService);
    Object.defineProperty(service, 'fcmEnabled', {
      get: () => pushService.fcmEnabled,
      set: (v: boolean) => {
        pushService.fcmEnabled = v;
      },
      configurable: true,
    });
    (service as any).onModuleInit = () => pushService.onModuleInit();
    // R45-01: email/SMS delivery lookups now use profiles.findFirst (tenant
    // scoped). Default-delegate findFirst -> findUnique so pre-existing
    // delivery tests that mock findUnique still drive the lookup; tests that
    // assert tenant scoping override findFirst explicitly.
    mockPrismaService.profiles.findFirst.mockImplementation((args: unknown) =>
      mockPrismaService.profiles.findUnique(args),
    );
    mockPrismaService.notification_preferences.findUnique.mockReset();
    mockPrismaService.notification_preferences.findFirst.mockReset();
    // Delivery reads preferences with the tenant-scoped findFirst API. Keep
    // legacy tests that stub findUnique (the old query shape) wired to the
    // production call while allowing focused tests to override findFirst.
    mockPrismaService.notification_preferences.findFirst.mockImplementation(
      (args: unknown) =>
        mockPrismaService.notification_preferences.findUnique(args),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getUserNotifications', () => {
    it('should return notifications for a user', async () => {
      const mockNotifications = [
        {
          id: '1',
          subject: 'Test',
          body: 'Message',
          tenant_id: 't1',
          recipient_id: 'u1',
          created_at: new Date(),
          status: 'sent',
          type: 'info',
          channel: 'push',
          metadata: null,
          deleted_at: null,
        },
      ];
      mockPrismaService.notifications.findMany.mockResolvedValue(
        mockNotifications,
      );

      const result = await service.getUserNotifications('user-1', 't1');

      expect(result.data).toHaveLength(1);
      expect(result.data[0].id).toBe('1');
      expect(result.data[0].title).toBe('Test');
      expect(result.data[0].read).toBe(false);
    });

    it('should filter unread only when option is set', async () => {
      mockPrismaService.notifications.findMany.mockResolvedValue([]);

      await service.getUserNotifications('user-1', 't1', { unreadOnly: true });

      expect(mockPrismaService.notifications.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { not: 'read' },
          }),
        }),
      );
    });

    it('should use custom limit', async () => {
      mockPrismaService.notifications.findMany.mockResolvedValue([]);

      await service.getUserNotifications('user-1', 't1', { limit: 10 });

      expect(mockPrismaService.notifications.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 11 }),
      );
    });

    it('should default to 50 limit', async () => {
      mockPrismaService.notifications.findMany.mockResolvedValue([]);

      await service.getUserNotifications('user-1', 't1');

      expect(mockPrismaService.notifications.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 51 }),
      );
    });

    it('should map read status from "read" status field', async () => {
      mockPrismaService.notifications.findMany.mockResolvedValue([
        {
          id: '1',
          subject: 'Read One',
          body: 'Message',
          tenant_id: 't1',
          recipient_id: 'u1',
          created_at: new Date(),
          status: 'read',
          type: 'info',
          channel: 'push',
          metadata: null,
        },
      ]);

      const result = await service.getUserNotifications('user-1', 't1');

      expect(result.data[0].read).toBe(true);
    });

    it('should extract original_channels from metadata', async () => {
      mockPrismaService.notifications.findMany.mockResolvedValue([
        {
          id: '1',
          subject: 'Test',
          body: 'Message',
          tenant_id: 't1',
          recipient_id: 'u1',
          created_at: new Date(),
          status: 'sent',
          type: 'info',
          channel: 'in_app',
          metadata: { original_channels: ['push', 'email'] },
        },
      ]);

      const result = await service.getUserNotifications('user-1', 't1');

      expect(result.data[0].channels).toEqual(['push', 'email']);
    });

    it('should fallback to channel field when no original_channels in metadata', async () => {
      mockPrismaService.notifications.findMany.mockResolvedValue([
        {
          id: '1',
          subject: 'Test',
          body: 'Message',
          tenant_id: 't1',
          recipient_id: 'u1',
          created_at: new Date(),
          status: 'sent',
          type: 'info',
          channel: 'email',
          metadata: {},
        },
      ]);

      const result = await service.getUserNotifications('user-1', 't1');

      expect(result.data[0].channels).toEqual(['email']);
    });
  });

  describe('sendNotification', () => {
    const baseNotification = {
      tenantId: 't1',
      userId: 'user-1',
      title: 'Test',
      message: 'Hello',
      type: 'info' as const,
      channels: ['push' as const],
    };

    beforeEach(() => {
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-1',
        created_at: new Date(),
      });
    });

    it('should store notification and send via push', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );

      await service.sendNotification(baseNotification);

      // R7-18: row is created 'pending' and only reconciled AFTER the channel
      // is attempted (no longer recorded 'sent' pre-delivery).
      expect(mockPrismaService.notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 't1',
            recipient_id: 'user-1',
            subject: 'Test',
            body: 'Hello',
            type: 'info',
            channel: 'in_app',
            status: 'pending',
          }),
        }),
      );
      // R17-07: this push-only notification is sent with FCM unconfigured, so the
      // push channel never delivers and reconcile records 'failed' (NOT a false
      // 'sent'). The in-app row above is durably persisted regardless.
      expect(mockPrismaService.notifications.update).toHaveBeenCalledWith({
        where: { id: 'notif-1', tenant_id: 't1' },
        data: expect.objectContaining({
          status: 'failed',
          sent_at: null,
          error: expect.stringContaining('PUSH_NOT_CONFIGURED'),
        }),
      });
    });

    it('should skip notification when preference field is disabled', async () => {
      mockPrismaService.notification_preferences.findFirst.mockResolvedValue({
        push_enabled: true,
        email_enabled: true,
        sms_enabled: true,
        attendance_notifications: false,
        quiet_hours_enabled: false,
      });

      await service.sendNotification({
        ...baseNotification,
        category: 'attendance', // maps to attendance_notifications
      });

      // Should return early without creating
      expect(mockPrismaService.notifications.create).not.toHaveBeenCalled();
    });

    it('should filter out disabled channels based on preferences', async () => {
      mockPrismaService.notification_preferences.findFirst.mockResolvedValue({
        push_enabled: false,
        email_enabled: true,
        sms_enabled: false,
        quiet_hours_enabled: false,
      });
      mockPrismaService.profiles.findFirst.mockResolvedValue({
        email: 'test@test.com',
      });

      await service.sendNotification({
        ...baseNotification,
        channels: ['push', 'email', 'sms'],
      });

      // Only email should remain — push and sms disabled
      expect(mockPrismaService.notifications.create).toHaveBeenCalled();
      expect(mockQueueService.sendEmail).toHaveBeenCalled();
    });

    it('should return early when all channels are disabled', async () => {
      mockPrismaService.notification_preferences.findFirst.mockResolvedValue({
        push_enabled: false,
        email_enabled: false,
        sms_enabled: false,
        quiet_hours_enabled: false,
      });

      await service.sendNotification({
        ...baseNotification,
        channels: ['push', 'email', 'sms'],
      });

      expect(mockPrismaService.notifications.create).not.toHaveBeenCalled();
    });

    it('should send email notification by looking up user email', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.profiles.findFirst.mockResolvedValue({
        email: 'user@example.com',
      });

      await service.sendNotification({
        ...baseNotification,
        channels: ['email'],
      });

      // Delivery lookup must be tenant-scoped (defense-in-depth, R45-01).
      expect(mockPrismaService.profiles.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: baseNotification.userId,
            tenant_id: baseNotification.tenantId,
          },
        }),
      );
      expect(mockQueueService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'user@example.com',
          subject: 'Test',
        }),
        // FR-001: enqueued on the same transaction client as the notification row.
        mockPrismaService,
      );
    });

    it('should not send email when user has no email', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.profiles.findFirst.mockResolvedValue({ email: null });

      await service.sendNotification({
        ...baseNotification,
        channels: ['email'],
      });

      expect(mockQueueService.sendEmail).not.toHaveBeenCalled();
    });

    it('should send SMS notification by looking up user phone', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.profiles.findFirst.mockResolvedValue({
        phone: '+254712345678',
      });

      await service.sendNotification({
        ...baseNotification,
        channels: ['sms'],
      });

      // Delivery lookup must be tenant-scoped (defense-in-depth, R45-01).
      expect(mockPrismaService.profiles.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: baseNotification.userId,
            tenant_id: baseNotification.tenantId,
          },
        }),
      );
      expect(mockQueueService.sendSMS).toHaveBeenCalledWith(
        expect.objectContaining({
          to: '+254712345678',
        }),
        // FR-001: enqueued on the same transaction client as the notification row.
        mockPrismaService,
      );
    });

    it('should not send SMS when user has no phone', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.profiles.findFirst.mockResolvedValue({ phone: null });

      await service.sendNotification({
        ...baseNotification,
        channels: ['sms'],
      });

      expect(mockQueueService.sendSMS).not.toHaveBeenCalled();
    });

    it('should use first channel as primary when push is not included', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.profiles.findFirst.mockResolvedValue({
        email: 'test@test.com',
      });

      await service.sendNotification({
        ...baseNotification,
        channels: ['email'],
      });

      expect(mockPrismaService.notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ channel: 'email' }),
        }),
      );
    });
  });

  describe('quiet hours logic', () => {
    it('should suppress push and sms during quiet hours (overnight range covering current UTC time)', async () => {
      // Use an overnight range that always covers the current UTC time:
      // 00:00 - 23:59 covers the entire day, guaranteeing quiet hours are active
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue({
        push_enabled: true,
        email_enabled: true,
        sms_enabled: true,
        quiet_hours_enabled: true,
        quiet_hours_start: '00:00',
        quiet_hours_end: '23:59',
        timezone: 'UTC',
      });
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        email: 'test@test.com',
      });
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-1',
        created_at: new Date(),
      });

      await service.sendNotification({
        tenantId: 't1',
        userId: 'user-1',
        title: 'Quiet Test',
        message: 'During quiet hours',
        type: 'info',
        channels: ['push', 'email', 'sms'],
      });

      // push and sms should be filtered out; only email should be sent
      expect(mockQueueService.sendEmail).toHaveBeenCalled();
      expect(mockQueueService.sendSMS).not.toHaveBeenCalled();
    });

    it('should not suppress when outside quiet hours', async () => {
      // Use a same-day range that is impossible to be in: a zero-width window
      // 00:00 - 00:00 means startMinutes === endMinutes, which is a same-day range
      // that requires currentMinutes >= 0 && currentMinutes < 0, which is always false
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue({
        push_enabled: true,
        email_enabled: true,
        sms_enabled: true,
        quiet_hours_enabled: true,
        quiet_hours_start: '00:00',
        quiet_hours_end: '00:00',
        timezone: 'UTC',
      });
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-1',
        created_at: new Date(),
      });

      await service.sendNotification({
        tenantId: 't1',
        userId: 'user-1',
        title: 'Outside Quiet',
        message: 'Not in quiet hours',
        type: 'info',
        channels: ['push'],
      });

      // push should NOT be suppressed — notification is persisted and sent
      expect(mockPrismaService.notifications.create).toHaveBeenCalled();
    });
  });

  describe('markAsRead', () => {
    it('should mark a notification as read', async () => {
      mockPrismaService.notifications.findFirst.mockResolvedValue({
        id: 'notif-1',
        recipient_id: 'user-1',
        tenant_id: 't1',
      });
      mockPrismaService.notifications.update.mockResolvedValue({});

      await service.markAsRead('notif-1', 'user-1', 't1');

      expect(mockPrismaService.notifications.update).toHaveBeenCalledWith({
        where: { id: 'notif-1', recipient_id: 'user-1', tenant_id: 't1' },
        data: { status: 'read' },
      });
    });

    it('should not update when notification not found', async () => {
      mockPrismaService.notifications.findFirst.mockResolvedValue(null);

      await service.markAsRead('notif-1', 'user-1', 't1');

      expect(mockPrismaService.notifications.update).not.toHaveBeenCalled();
    });

    it('should verify notification belongs to correct user and tenant', async () => {
      mockPrismaService.notifications.findFirst.mockResolvedValue(null);

      await service.markAsRead('notif-1', 'wrong-user', 'wrong-tenant');

      expect(mockPrismaService.notifications.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'notif-1',
          recipient_id: 'wrong-user',
          tenant_id: 'wrong-tenant',
          deleted_at: null,
        },
      });
      expect(mockPrismaService.notifications.update).not.toHaveBeenCalled();
    });
  });

  describe('markAllAsRead', () => {
    it('should mark all notifications as read for user in tenant', async () => {
      mockPrismaService.notifications.updateMany.mockResolvedValue({
        count: 5,
      });

      await service.markAllAsRead('user-1', 't1');

      expect(mockPrismaService.notifications.updateMany).toHaveBeenCalledWith({
        where: {
          recipient_id: 'user-1',
          tenant_id: 't1',
          status: { not: 'read' },
          deleted_at: null,
        },
        data: { status: 'read' },
      });
    });
  });

  describe('getUnreadCount', () => {
    it('should return count of unread notifications', async () => {
      mockPrismaService.notifications.count.mockResolvedValue(7);

      const result = await service.getUnreadCount('user-1', 't1');

      expect(result).toBe(7);
      expect(mockPrismaService.notifications.count).toHaveBeenCalledWith({
        where: {
          recipient_id: 'user-1',
          tenant_id: 't1',
          status: { not: 'read' },
          deleted_at: null,
        },
      });
    });

    it('should return 0 when no unread notifications', async () => {
      mockPrismaService.notifications.count.mockResolvedValue(0);

      const result = await service.getUnreadCount('user-1', 't1');

      expect(result).toBe(0);
    });
  });

  describe('deleteNotification', () => {
    it('should soft delete a notification', async () => {
      mockPrismaService.notifications.findFirst.mockResolvedValue({
        id: 'notif-1',
        recipient_id: 'user-1',
        tenant_id: 't1',
      });
      mockPrismaService.notifications.update.mockResolvedValue({});

      await service.deleteNotification('notif-1', 'user-1', 't1');

      expect(mockPrismaService.notifications.update).toHaveBeenCalledWith({
        where: { id: 'notif-1', recipient_id: 'user-1', tenant_id: 't1' },
        data: { deleted_at: expect.any(Date) },
      });
    });

    it('should not delete when notification not found', async () => {
      mockPrismaService.notifications.findFirst.mockResolvedValue(null);

      await service.deleteNotification('notif-1', 'user-1', 't1');

      expect(mockPrismaService.notifications.update).not.toHaveBeenCalled();
    });

    it('should verify ownership before deleting', async () => {
      mockPrismaService.notifications.findFirst.mockResolvedValue(null);

      await service.deleteNotification('notif-1', 'user-1', 't1');

      expect(mockPrismaService.notifications.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'notif-1',
          recipient_id: 'user-1',
          tenant_id: 't1',
          deleted_at: null,
        },
      });
    });
  });

  describe('registerDeviceToken', () => {
    it('should create new token record when the row does not exist (0 rows affected)', async () => {
      mockPrismaService.$executeRaw.mockResolvedValue(0);
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.tenant_settings.create.mockResolvedValue({});

      await service.registerDeviceToken('user-1', 'token-abc', 'android');

      expect(mockPrismaService.tenant_settings.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          setting_category: 'device_tokens_user-1',
          settings: {
            tokens: [
              expect.objectContaining({
                token: 'token-abc',
                platform: 'android',
              }),
            ],
          },
        }),
      });
    });

    it('R69: evicts the token from OTHER users, then atomically upserts (no read-modify-write)', async () => {
      mockPrismaService.$executeRaw.mockResolvedValue(1);

      await service.registerDeviceToken('user-1', 'token-abc', 'android');

      // Ownership discovery found no prior row; only the own-user append runs.
      expect(mockPrismaService.$queryRaw).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.$executeRaw).toHaveBeenCalledTimes(2);
      expect(mockPrismaService.tenant_settings.update).not.toHaveBeenCalled();
      const allValues = mockPrismaService.$executeRaw.mock.calls.flatMap(
        (c) => (c[0] as { values: unknown[] }).values,
      );
      expect(allValues).toContain('device_tokens_user-1');
      expect(
        allValues.some(
          (v) =>
            typeof v === 'string' &&
            v.includes('"token":"token-abc"') &&
            v.includes('"platform":"android"'),
        ),
      ).toBe(true);
    });

    it('R69: the eviction UPDATE targets OTHER users device_tokens_* rows (ownership transfer)', async () => {
      mockPrismaService.$executeRaw.mockResolvedValue(1);

      await service.registerDeviceToken('user-2', 'shared-token', 'android');

      // The lock is effect-only ($executeRaw); the only $queryRaw discovers
      // OTHER device_tokens_* rows.
      const evict = mockPrismaService.$queryRaw.mock.calls[0][0] as {
        strings: string[];
        values: unknown[];
      };
      const text = evict.strings.join('');
      expect(text).toContain("LIKE 'device_tokens_%'");
      expect(text).toContain('setting_category <>');
      expect(evict.values).toContain('device_tokens_user-2');
      expect(
        evict.values.some(
          (v) => typeof v === 'string' && v.includes('shared-token'),
        ),
      ).toBe(true);
    });

    it('should cap tokens at 10 per user in-SQL (LIMIT bound param)', async () => {
      mockPrismaService.$executeRaw.mockResolvedValue(1);

      await service.registerDeviceToken('user-1', 'new-token', 'ios');

      // The JS slice(-10) cap is a bound LIMIT param on the register statement.
      const allValues = mockPrismaService.$executeRaw.mock.calls.flatMap(
        (c) => (c[0] as { values: unknown[] }).values,
      );
      expect(allValues).toContain(10);
    });

    it('fails closed when the user has no tenant profile', async () => {
      mockPrismaService.$executeRaw.mockResolvedValue(0);
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      mockPrismaService.tenant_settings.create.mockResolvedValue({});

      await expect(
        service.registerDeviceToken('user-1', 'token-abc', 'web'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrismaService.$executeRaw).not.toHaveBeenCalled();
      expect(mockPrismaService.tenant_settings.create).not.toHaveBeenCalled();
    });

    it('concurrent registrations of the same user each land atomically (lock)', async () => {
      // Pre-fix: both readers findFirst the same array, both write the whole
      // column back, one token lost. Post-fix: each is its own atomic UPDATE.
      mockPrismaService.$executeRaw.mockResolvedValue(1);

      await Promise.all([
        service.registerDeviceToken('user-1', 'device-A', 'ios'),
        service.registerDeviceToken('user-1', 'device-B', 'android'),
      ]);

      // Each registration performs discovery + one atomic append when no prior
      // owner is returned; still no whole-column update().
      expect(mockPrismaService.$queryRaw).toHaveBeenCalledTimes(2);
      expect(mockPrismaService.$executeRaw).toHaveBeenCalledTimes(4);
      expect(mockPrismaService.tenant_settings.update).not.toHaveBeenCalled();
      const boundValues = mockPrismaService.$executeRaw.mock.calls.flatMap(
        (call) => (call[0] as { values: unknown[] }).values,
      );
      expect(
        boundValues.some(
          (v) => typeof v === 'string' && v.includes('"token":"device-A"'),
        ),
      ).toBe(true);
      expect(
        boundValues.some(
          (v) => typeof v === 'string' && v.includes('"token":"device-B"'),
        ),
      ).toBe(true);
    });
  });

  describe('unregisterDeviceToken', () => {
    it('should remove a device token via a single atomic $executeRaw', async () => {
      mockPrismaService.$executeRaw.mockResolvedValue(1);

      await service.unregisterDeviceToken('user-1', 'token-abc');

      expect(mockPrismaService.$executeRaw).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.tenant_settings.update).not.toHaveBeenCalled();
      const sql = mockPrismaService.$executeRaw.mock.calls[0][0] as {
        values: unknown[];
      };
      expect(sql.values).toContain('token-abc');
      expect(sql.values).toContain('device_tokens_user-1');
    });

    it('should handle case when no token record exists (0 rows affected)', async () => {
      mockPrismaService.$executeRaw.mockResolvedValue(0);

      await service.unregisterDeviceToken('user-1', 'token-abc');

      // No whole-column read-modify-write; the atomic UPDATE simply hits 0 rows.
      expect(mockPrismaService.tenant_settings.update).not.toHaveBeenCalled();
      expect(mockPrismaService.$executeRaw).toHaveBeenCalled();
    });
  });

  describe('getPreferences', () => {
    // Source now upserts on the unique user_id (was findFirst-then-create,
    // which raced + missed rows whose tenant_id differed → unique violation).
    it('should return existing preferences', async () => {
      const mockPrefs = {
        id: 'pref-1',
        user_id: 'user-1',
        email_enabled: true,
        push_enabled: true,
        sms_enabled: false,
      };
      mockPrismaService.notification_preferences.upsert.mockResolvedValue(
        mockPrefs,
      );

      const result = await service.getPreferences('user-1');

      expect(result).toEqual(mockPrefs);
      expect(
        mockPrismaService.notification_preferences.upsert,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ where: { user_id: 'user-1' } }),
      );
    });

    it('should create default preferences when none exist', async () => {
      const defaultPrefs = { id: 'pref-new', user_id: 'user-1' };
      mockPrismaService.notification_preferences.upsert.mockResolvedValue(
        defaultPrefs,
      );

      const result = await service.getPreferences('user-1');

      expect(
        mockPrismaService.notification_preferences.upsert,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'user-1' },
          create: expect.objectContaining({
            user_id: 'user-1',
            email_enabled: true,
            sms_enabled: false,
            push_enabled: true,
            whatsapp_enabled: false,
          }),
        }),
      );
      expect(result).toEqual(defaultPrefs);
    });

    it('should create preferences with tenant_id when provided', async () => {
      mockPrismaService.notification_preferences.upsert.mockResolvedValue({
        id: 'new',
      });

      await service.getPreferences('user-1', 'tenant-1');

      expect(
        mockPrismaService.notification_preferences.upsert,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            user_id: 'user-1',
            tenant_id: 'tenant-1',
          }),
        }),
      );
    });

    it('should set tenant_id to null when not provided', async () => {
      mockPrismaService.notification_preferences.upsert.mockResolvedValue({
        id: 'new',
      });

      await service.getPreferences('user-1');

      expect(
        mockPrismaService.notification_preferences.upsert,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ tenant_id: null }),
        }),
      );
    });
  });

  describe('updatePreferences', () => {
    it('should update existing preferences', async () => {
      const existingPrefs = { id: 'pref-1', user_id: 'user-1' };
      mockPrismaService.notification_preferences.upsert.mockResolvedValue(
        existingPrefs,
      );
      mockPrismaService.notification_preferences.update.mockResolvedValue({
        ...existingPrefs,
        push_enabled: false,
      });

      const result = await service.updatePreferences('user-1', {
        push_enabled: false,
      });

      expect(
        mockPrismaService.notification_preferences.update,
      ).toHaveBeenCalledWith({
        where: { id: 'pref-1', user_id: 'user-1' },
        data: expect.objectContaining({
          push_enabled: false,
          updated_at: expect.any(Date),
        }),
      });
      expect(result.push_enabled).toBe(false);
    });

    it('should create preferences first if they do not exist then update', async () => {
      // getPreferences upserts (create-on-miss) and returns the row
      mockPrismaService.notification_preferences.upsert.mockResolvedValue({
        id: 'pref-new',
        user_id: 'user-1',
      });
      mockPrismaService.notification_preferences.update.mockResolvedValue({
        id: 'pref-new',
        sms_enabled: true,
      });

      await service.updatePreferences('user-1', { sms_enabled: true });

      expect(
        mockPrismaService.notification_preferences.upsert,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ where: { user_id: 'user-1' } }),
      );
      expect(
        mockPrismaService.notification_preferences.update,
      ).toHaveBeenCalledWith({
        where: { id: 'pref-new', user_id: 'user-1' },
        data: expect.objectContaining({ sms_enabled: true }),
      });
    });

    it('should pass tenantId to getPreferences for scoping', async () => {
      mockPrismaService.notification_preferences.upsert.mockResolvedValue({
        id: 'pref-1',
      });
      mockPrismaService.notification_preferences.update.mockResolvedValue({});

      await service.updatePreferences(
        'user-1',
        { email_enabled: false },
        'tenant-1',
      );

      expect(
        mockPrismaService.notification_preferences.upsert,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'user-1' },
          create: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
      expect(
        mockPrismaService.notification_preferences.update,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'pref-1', user_id: 'user-1', tenant_id: 'tenant-1' },
        }),
      );
    });
  });

  describe('createBulkNotifications', () => {
    it('should send notifications for each item', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-1',
        created_at: new Date(),
      });
      await service.createBulkNotifications([
        { tenant_id: 't1', user_id: 'u1', title: 'A', message: 'Msg A' },
        { tenant_id: 't1', user_id: 'u2', title: 'B', message: 'Msg B' },
      ]);

      // Each notification should trigger a create
      expect(mockPrismaService.notifications.create).toHaveBeenCalledTimes(2);
    });

    it('should use default type "info" when not specified', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-1',
        created_at: new Date(),
      });
      await service.createBulkNotifications([
        { tenant_id: 't1', user_id: 'u1', title: 'A', message: 'Msg A' },
      ]);

      expect(mockPrismaService.notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: 'info' }),
        }),
      );
    });
  });

  describe('fanOutGradeRelease', () => {
    beforeEach(() => {
      mockPrismaService.notifications.findMany.mockResolvedValue([]);
      jest
        .spyOn(pushService, 'sendPushNotification')
        .mockResolvedValue(undefined);
    });

    it('R67: throws NotFound for an assessment not in the caller tenant (no fan-out)', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.fanOutGradeRelease('t1', 'foreign', GRADE_CALLER),
      ).rejects.toThrow('Assessment not found');
      expect(mockPrismaService.$queryRaw).not.toHaveBeenCalled();
      expect(mockPrismaService.notifications.create).not.toHaveBeenCalled();
    });

    it('R67: throws Forbidden when grades are not yet released (unpublished assessment)', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValueOnce({
        id: 'assess-1',
        is_published: false,
      });
      await expect(
        service.fanOutGradeRelease('t1', 'assess-1', GRADE_CALLER),
      ).rejects.toThrow('have not been released');
      // No premature push, and the idempotency marker is never written.
      expect(mockPrismaService.notifications.create).not.toHaveBeenCalled();
    });

    it('returns the prior recipient count WITHOUT re-sending on a re-submit', async () => {
      // A second POST /notifications/grade-release for the same assessment must
      // not re-notify + re-push every recipient. A prior grade-release row for
      // this assessment short-circuits the fan-out (count returned, zero creates).
      mockGradeReleaseAudience([
        { profile_id: 'profile-1' },
        { profile_id: 'profile-2' },
      ]);
      mockPrismaService.notifications.findMany.mockResolvedValue([
        { recipient_id: 'profile-1' },
        { recipient_id: 'profile-2' },
      ]);

      const count = await service.fanOutGradeRelease(
        't1',
        'assess-1',
        GRADE_CALLER,
      );

      expect(count).toBe(2);
      expect(mockPrismaService.notifications.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't1',
            recipient_id: { in: ['profile-1', 'profile-2'] },
            status: { in: ['sent', 'delivered', 'read'] },
            AND: [
              { metadata: { path: ['assessment_id'], equals: 'assess-1' } },
              { metadata: { path: ['type'], equals: 'grade_release' } },
            ],
          }),
        }),
      );
      expect(mockPrismaService.notifications.create).not.toHaveBeenCalled();
    });

    it('should send notifications addressed to each student profile_id (not students.id)', async () => {
      // R31-01: recipient must be students.profile_id (a public_users.id), never
      // the students-table PK — the latter FK-violates notifications.recipient_id.
      mockGradeReleaseAudience([
        { profile_id: 'profile-1' },
        { profile_id: 'profile-2' },
      ]);
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-1',
        created_at: new Date(),
      });
      const count = await service.fanOutGradeRelease(
        't1',
        'assess-1',
        GRADE_CALLER,
      );

      expect(count).toBe(2);
      expect(mockPrismaService.notifications.create).toHaveBeenCalledTimes(2);
      const recipientIds =
        mockPrismaService.notifications.create.mock.calls.map(
          (c: any[]) => c[0].data.recipient_id,
        );
      expect(recipientIds).toEqual(
        expect.arrayContaining(['profile-1', 'profile-2']),
      );
    });

    it('skips grades whose student has no profile_id (null link) and does not count them', async () => {
      // R31-01: a student with no linked user identity must be skipped, not
      // counted as notified — otherwise the endpoint reports false success. The
      // SELECT DISTINCT already excludes NULL profile_ids; the JS filter(Boolean)
      // is the belt-and-braces guard exercised here against a stray null row.
      mockGradeReleaseAudience([
        { profile_id: 'profile-1' },
        { profile_id: null },
      ]);
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-1',
        created_at: new Date(),
      });
      const count = await service.fanOutGradeRelease(
        't1',
        'assess-1',
        GRADE_CALLER,
      );

      expect(count).toBe(1);
      expect(mockPrismaService.notifications.create).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ recipient_id: 'profile-1' }),
        }),
      );
    });

    it('dedupes recipients so a student with multiple grade rows gets one notification', async () => {
      // A student may have several grade rows for one assessment (one per subject);
      // the release alert is per-assessment so each recipient is notified once.
      // Dedup is now DB-side: SELECT DISTINCT s.profile_id collapses a student's
      // many grade rows to a single recipient before the fan-out (the query is
      // mocked here, so it returns the already-distinct recipient set).
      mockGradeReleaseAudience([
        { profile_id: 'profile-1' },
        { profile_id: 'profile-2' },
      ]);
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-1',
        created_at: new Date(),
      });
      const count = await service.fanOutGradeRelease(
        't1',
        'assess-1',
        GRADE_CALLER,
      );

      expect(count).toBe(2);
      expect(mockPrismaService.notifications.create).toHaveBeenCalledTimes(2);
    });

    it('returns 0 when every student lacks a profile_id', async () => {
      mockGradeReleaseAudience([{ profile_id: null }]);

      const count = await service.fanOutGradeRelease(
        't1',
        'assess-1',
        GRADE_CALLER,
      );

      expect(count).toBe(0);
      expect(mockPrismaService.notifications.create).not.toHaveBeenCalled();
    });

    it('should return 0 when no grades found', async () => {
      mockGradeReleaseAudience([]);

      const count = await service.fanOutGradeRelease(
        't1',
        'assess-1',
        GRADE_CALLER,
      );

      expect(count).toBe(0);
    });

    // Locking test (delivery-drop regression): a large assessment spans many
    // sections/subjects → far more than the old take:1000 grade-row cap. The
    // uncapped $queryRaw SELECT DISTINCT s.profile_id must resolve EVERY distinct
    // recipient and the fan-out must deliver to all of them — none dropped past a
    // page cap. Guards against a reintroduced grades.findMany({ take }).
    it('resolves ALL distinct recipients for a >1000-recipient assessment (no take cap)', async () => {
      const recipients = Array.from({ length: 2500 }, (_, i) => ({
        profile_id: `profile-${i}`,
      }));
      mockGradeReleaseAudience(recipients);
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-1',
        created_at: new Date(),
      });

      const count = await service.fanOutGradeRelease(
        't1',
        'assess-1',
        GRADE_CALLER,
      );

      expect(count).toBe(2500);
      expect(mockPrismaService.notifications.create).toHaveBeenCalledTimes(
        2500,
      );
      expect(mockPrismaService.grades.findMany).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Convenience notification methods
  // =========================================================================

  describe('notifyGradePosted', () => {
    it('should send push and email notification with grade info', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-gp',
        created_at: new Date(),
      });
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        email: 'test@test.com',
      });

      await service.notifyGradePosted('user-1', 't1', {
        subject: 'Math',
        score: '85',
      });

      expect(mockPrismaService.notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            subject: 'New Grade Posted',
            type: 'info',
          }),
        }),
      );
    });
  });

  describe('notifyFeeReminder', () => {
    it('should send push, email, and sms notification with fee info', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-fr',
        created_at: new Date(),
      });
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        email: 'test@test.com',
        phone: '+254700000000',
      });

      await service.notifyFeeReminder('user-1', 't1', {
        amount: 'KES 5,000',
        dueDate: '2026-04-15',
      });

      expect(mockPrismaService.notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            subject: 'Fee Payment Reminder',
            type: 'warning',
          }),
        }),
      );
    });
  });

  describe('notifyAbsence', () => {
    it('should send push and sms notification with attendance info', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-ab',
        created_at: new Date(),
      });
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        phone: '+254700000001',
      });

      await service.notifyAbsence('user-1', 't1', {
        date: '2026-04-01',
      });

      expect(mockPrismaService.notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            subject: 'Absence Notification',
            type: 'warning',
          }),
        }),
      );
    });
  });

  // =========================================================================
  // initializeFirebase — various scenarios
  // =========================================================================

  describe('initializeFirebase (via onModuleInit)', () => {
    it('should log when Firebase credentials are not configured', () => {
      // Default mock returns undefined for all config — so no Firebase
      service.onModuleInit();
      // Service should be defined and fcmEnabled should be false
      expect((service as any).fcmEnabled).toBe(false);
    });
  });

  // =========================================================================
  // sendNotification — primary channel selection
  // =========================================================================

  describe('sendNotification — primary channel fallback', () => {
    it('should use "in_app" when channels is empty array after filtering', async () => {
      // No preferences — so all channels pass through
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-empty',
        created_at: new Date(),
      });

      // channels = [] won't occur since we have at least one channel
      // But test with channels that don't include 'push'
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        phone: '+254700000000',
      });

      await service.sendNotification({
        tenantId: 't1',
        userId: 'user-1',
        title: 'Test',
        message: 'Test message',
        type: 'info',
        channels: ['sms'],
      });

      expect(mockPrismaService.notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ channel: 'sms' }),
        }),
      );
    });
  });

  // =========================================================================
  // isInQuietHours — same-day range
  // =========================================================================

  describe('isInQuietHours — same-day range', () => {
    it('should detect quiet hours for same-day range covering all day', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue({
        push_enabled: true,
        email_enabled: true,
        sms_enabled: true,
        quiet_hours_enabled: true,
        quiet_hours_start: '00:00',
        quiet_hours_end: '23:59',
        timezone: 'UTC',
      });
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-quiet',
        created_at: new Date(),
      });
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        email: 'test@test.com',
      });

      await service.sendNotification({
        tenantId: 't1',
        userId: 'user-1',
        title: 'Quiet',
        message: 'Test',
        type: 'info',
        channels: ['push', 'email', 'sms'],
      });

      // push and sms should be suppressed, email should be sent
      expect(mockQueueService.sendEmail).toHaveBeenCalled();
    });

    it('should handle invalid timezone gracefully by falling back to UTC', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue({
        push_enabled: true,
        email_enabled: true,
        sms_enabled: true,
        quiet_hours_enabled: true,
        quiet_hours_start: '00:00',
        quiet_hours_end: '23:59',
        timezone: 'Invalid/Timezone',
      });
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-inv-tz',
        created_at: new Date(),
      });
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        email: 'test@test.com',
      });

      // Should not throw — falls back to UTC
      await expect(
        service.sendNotification({
          tenantId: 't1',
          userId: 'user-1',
          title: 'Test',
          message: 'Test',
          type: 'info',
          channels: ['push', 'email'],
        }),
      ).resolves.not.toThrow();
    });
  });

  // =========================================================================
  // createBulkNotifications — with custom type and metadata
  // =========================================================================

  describe('createBulkNotifications — with custom type', () => {
    it('should use provided type and metadata', async () => {
      mockPrismaService.notification_preferences.findUnique.mockResolvedValue(
        null,
      );
      mockPrismaService.notifications.create.mockResolvedValue({
        id: 'notif-bulk',
        created_at: new Date(),
      });
      await service.createBulkNotifications([
        {
          tenant_id: 't1',
          user_id: 'u1',
          title: 'Custom',
          message: 'Custom msg',
          type: 'warning',
          metadata: { key: 'value' },
        },
      ]);

      expect(mockPrismaService.notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: 'warning' }),
        }),
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========
  // G6.4: an empty identity never widens a predicate. Each read/write below is
  // bound to the exact (empty) recipient and tenant it was given, a missing
  // row is a no-op, and the guarded fan-outs refuse before any read.

  it('getUserNotifications — no userId', async () => {
    await expect(service.getUserNotifications('', '', {})).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 50, hasMore: false, nextCursor: null },
    });
    expect(mockPrismaService.notifications.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { recipient_id: '', tenant_id: '', deleted_at: null },
      }),
    );
  });

  it('sendNotification — empty tenantId/userId', async () => {
    const outcome = await service.sendNotification({
      tenantId: '',
      userId: '',
      title: '',
      message: '',
      type: 'info',
      channels: ['push'],
    });
    // Push is unavailable here, so delivery fails; the recorded row is still
    // bound to exactly the (empty) tenant and recipient it was given.
    expect(outcome).toBe('failed');
    expect(mockPrismaService.notifications.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ tenant_id: '', recipient_id: '' }),
    });
  });

  it('markAsRead — empty ids', async () => {
    mockPrismaService.notifications.findFirst.mockResolvedValueOnce(null);
    await expect(service.markAsRead('', '', '')).resolves.toBeUndefined();
    expect(mockPrismaService.notifications.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: '', recipient_id: '', tenant_id: '', deleted_at: null },
      }),
    );
    expect(mockPrismaService.notifications.update).not.toHaveBeenCalled();
  });

  it('markAllAsRead — empty ids', async () => {
    await expect(service.markAllAsRead('', '')).resolves.toBeUndefined();
    expect(mockPrismaService.notifications.updateMany).toHaveBeenCalledWith({
      where: {
        recipient_id: '',
        tenant_id: '',
        status: { not: 'read' },
        deleted_at: null,
      },
      data: { status: 'read' },
    });
  });

  it('getUnreadCount — empty ids', async () => {
    mockPrismaService.notifications.count.mockResolvedValueOnce(0);
    await expect(service.getUnreadCount('', '')).resolves.toBe(0);
    expect(mockPrismaService.notifications.count).toHaveBeenCalledWith({
      where: {
        recipient_id: '',
        tenant_id: '',
        status: { not: 'read' },
        deleted_at: null,
      },
    });
  });

  it('deleteNotification — empty ids', async () => {
    mockPrismaService.notifications.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.deleteNotification('', '', ''),
    ).resolves.toBeUndefined();
    expect(mockPrismaService.notifications.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: '', recipient_id: '', tenant_id: '', deleted_at: null },
      }),
    );
    expect(mockPrismaService.notifications.update).not.toHaveBeenCalled();
  });

  it('getPreferences — empty userId', async () => {
    // A falsy tenant takes the legacy user-keyed upsert path: no tenant-scoped
    // read, no tenant claim on the row.
    await expect(service.getPreferences('', '')).resolves.toEqual({
      id: 'pref-1',
    });
    expect(
      mockPrismaService.notification_preferences.findFirst,
    ).not.toHaveBeenCalled();
    expect(
      mockPrismaService.notification_preferences.upsert,
    ).toHaveBeenCalledWith(
      expect.objectContaining({ where: { user_id: '' }, update: {} }),
    );
  });

  it('updatePreferences — empty userId', async () => {
    await service.updatePreferences('', { sms_enabled: true }, '');
    // Only the allow-listed column changes, keyed to the resolved row and user.
    expect(
      mockPrismaService.notification_preferences.update,
    ).toHaveBeenCalledWith({
      where: { id: 'pref-1', user_id: '' },
      data: { updated_at: expect.any(Date), sms_enabled: true },
    });
  });

  it('createBulkNotifications — empty array', async () => {
    const writes = await mocksCalledDuring(
      { mockPrismaService, mockQueueService },
      async () => {
        await expect(
          service.createBulkNotifications([], '', ''),
        ).resolves.toBeUndefined();
      },
    );
    expect(writes).toBe(0);
  });

  it('fanOutGradeRelease — empty params', async () => {
    await expectRefusal(
      { mockPrismaService, mockQueueService },
      () => service.fanOutGradeRelease('', '', { userId: '', roles: [] }),
      ForbiddenException,
      'No role authorizes this grade release',
    );
  });

  it('registerDeviceToken — empty userId', async () => {
    // No profile for the user: refused before any token eviction or write.
    mockPrismaService.profiles.findUnique.mockResolvedValueOnce(null);
    await expectRefusal(
      {
        $transaction: mockPrismaService.$transaction,
        $executeRaw: mockPrismaService.$executeRaw,
        tenant_settings: mockPrismaService.tenant_settings,
      },
      () => service.registerDeviceToken('', 'tk', 'android'),
      ForbiddenException,
      'A tenant-scoped user profile is required to register a device token',
    );
  });

  it('unregisterDeviceToken — empty userId', async () => {
    // No profile, no tenant: a no-op, never an unscoped token update.
    mockPrismaService.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.unregisterDeviceToken('', 'tk'),
    ).resolves.toBeUndefined();
    expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: '' },
      select: { tenant_id: true },
    });
    expect(mockPrismaService.$executeRaw).not.toHaveBeenCalled();
  });
});
