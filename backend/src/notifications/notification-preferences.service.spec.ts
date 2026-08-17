import { Test, TestingModule } from '@nestjs/testing';
import { NotificationPreferencesService } from './notification-preferences.service';
import { PrismaService } from '../prisma/prisma.service';

describe('NotificationPreferencesService', () => {
  let service: NotificationPreferencesService;
  let prisma: {
    notification_preferences: { upsert: jest.Mock; update: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      notification_preferences: {
        upsert: jest.fn().mockResolvedValue({ id: 'pref-1', user_id: 'u-1' }),
        update: jest.fn().mockResolvedValue({ id: 'pref-1' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationPreferencesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(NotificationPreferencesService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getPreferences', () => {
    it('upserts on user_id alone so an existing row in another tenant is reused', async () => {
      const row = await service.getPreferences('u-1', 't-1');

      expect(row).toEqual({ id: 'pref-1', user_id: 'u-1' });
      expect(prisma.notification_preferences.upsert).toHaveBeenCalledTimes(1);
      const arg = prisma.notification_preferences.upsert.mock.calls[0][0];
      // Keyed on user_id only: adding tenant_id here reintroduces the
      // unique(user_id) violation when the stored row has a different tenant.
      expect(arg.where).toEqual({ user_id: 'u-1' });
      expect(arg.update).toEqual({});
      expect(arg.create).toEqual({
        user_id: 'u-1',
        tenant_id: 't-1',
        email_enabled: true,
        sms_enabled: false,
        push_enabled: true,
        whatsapp_enabled: false,
        grade_notifications: true,
        attendance_notifications: true,
        fee_notifications: true,
        announcement_notifications: true,
      });
    });

    it('creates with a null tenant_id when the caller has no tenant', async () => {
      await service.getPreferences('u-2');

      expect(
        prisma.notification_preferences.upsert.mock.calls[0][0].create,
      ).toMatchObject({ user_id: 'u-2', tenant_id: null });
    });
  });

  describe('updatePreferences', () => {
    it('writes every allowlisted channel and category flag it is given', async () => {
      const result = await service.updatePreferences(
        'u-1',
        {
          email_enabled: true,
          sms_enabled: true,
          push_enabled: true,
          whatsapp_enabled: true,
          grade_notifications: true,
          attendance_notifications: true,
          fee_notifications: true,
          announcement_notifications: true,
        },
        't-1',
      );

      expect(result).toEqual({ id: 'pref-1' });
      expect(prisma.notification_preferences.update).toHaveBeenCalledTimes(1);
      const arg = prisma.notification_preferences.update.mock.calls[0][0];
      // The row id comes from the upsert, so a user without a stored row still
      // updates their freshly created preferences instead of 404-ing.
      expect(arg.where).toEqual({ id: 'pref-1' });
      expect(arg.data).toEqual({
        updated_at: expect.any(Date),
        email_enabled: true,
        sms_enabled: true,
        push_enabled: true,
        whatsapp_enabled: true,
        grade_notifications: true,
        attendance_notifications: true,
        fee_notifications: true,
        announcement_notifications: true,
      });
    });

    it('persists opt-OUTs — a false flag is written, not dropped as falsy', async () => {
      await service.updatePreferences('u-1', {
        email_enabled: false,
        sms_enabled: false,
        push_enabled: false,
        whatsapp_enabled: false,
        grade_notifications: false,
        attendance_notifications: false,
        fee_notifications: false,
        announcement_notifications: false,
      });

      expect(
        prisma.notification_preferences.update.mock.calls[0][0].data,
      ).toEqual({
        updated_at: expect.any(Date),
        email_enabled: false,
        sms_enabled: false,
        push_enabled: false,
        whatsapp_enabled: false,
        grade_notifications: false,
        attendance_notifications: false,
        fee_notifications: false,
        announcement_notifications: false,
      });
    });

    it('leaves omitted flags untouched instead of resetting them', async () => {
      await service.updatePreferences('u-1', { sms_enabled: true });

      const data = prisma.notification_preferences.update.mock.calls[0][0].data;
      expect(Object.keys(data).sort()).toEqual(['sms_enabled', 'updated_at']);
      expect(data.sms_enabled).toBe(true);
      expect(data.updated_at).toBeInstanceOf(Date);
    });

    it('forwards the caller tenant to the get-or-create before updating', async () => {
      await service.updatePreferences('u-3', { push_enabled: false }, 't-9');

      expect(
        prisma.notification_preferences.upsert.mock.calls[0][0].create,
      ).toMatchObject({ user_id: 'u-3', tenant_id: 't-9' });
      expect(prisma.notification_preferences.update).toHaveBeenCalledTimes(1);
    });

    it('does not attempt the update when the get-or-create fails', async () => {
      prisma.notification_preferences.upsert.mockRejectedValueOnce(
        new Error('unique constraint'),
      );

      await expect(
        service.updatePreferences('u-1', { email_enabled: true }),
      ).rejects.toThrow('unique constraint');
      expect(prisma.notification_preferences.update).not.toHaveBeenCalled();
    });
  });
});
