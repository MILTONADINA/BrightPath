import { Test, TestingModule } from '@nestjs/testing';
import { NotificationPreferencesService } from './notification-preferences.service';
import { PrismaService } from '../prisma/prisma.service';

describe('NotificationPreferencesService', () => {
  let service: NotificationPreferencesService;
  let prisma: {
    notification_preferences: {
      upsert: jest.Mock;
      update: jest.Mock;
      findFirst: jest.Mock;
      updateMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      notification_preferences: {
        upsert: jest.fn().mockResolvedValue({ id: 'pref-1', user_id: 'u-1' }),
        update: jest.fn().mockResolvedValue({ id: 'pref-1' }),
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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
    it('returns an already tenant-scoped row without mutating it', async () => {
      const scoped = { id: 'pref-1', user_id: 'u-1', tenant_id: 't-1' };
      prisma.notification_preferences.findFirst.mockResolvedValueOnce(scoped);

      await expect(service.getPreferences('u-1', 't-1')).resolves.toEqual(
        scoped,
      );
      expect(prisma.notification_preferences.upsert).not.toHaveBeenCalled();
      expect(prisma.notification_preferences.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a preference row owned by a different tenant', async () => {
      prisma.notification_preferences.upsert.mockResolvedValueOnce({
        id: 'pref-1',
        user_id: 'u-1',
        tenant_id: 'other-tenant',
      });

      await expect(service.getPreferences('u-1', 't-1')).rejects.toThrow(
        'Notification preferences are out of scope',
      );
      expect(prisma.notification_preferences.updateMany).not.toHaveBeenCalled();
    });

    it('binds a legacy NULL-tenant row before returning it', async () => {
      const row = await service.getPreferences('u-1', 't-1');

      expect(row).toEqual({ id: 'pref-1', user_id: 'u-1', tenant_id: 't-1' });
      expect(prisma.notification_preferences.upsert).toHaveBeenCalledTimes(1);
      const arg = prisma.notification_preferences.upsert.mock.calls[0][0];
      // The unique user_id remains the upsert key; ownership is checked before
      // the upsert and the NULL legacy row is claimed with an exact predicate.
      expect(arg.where).toEqual({ user_id: 'u-1' });
      expect(arg.update).toEqual({ tenant_id: 't-1' });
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
      expect(prisma.notification_preferences.updateMany).toHaveBeenCalledWith({
        where: { id: 'pref-1', user_id: 'u-1', tenant_id: null },
        data: { tenant_id: 't-1' },
      });
    });

    it('creates with a null tenant_id when the caller has no tenant', async () => {
      await service.getPreferences('u-2');

      expect(
        prisma.notification_preferences.upsert.mock.calls[0][0].create,
      ).toMatchObject({ user_id: 'u-2', tenant_id: null });
    });

    it('fails closed when a legacy row cannot be claimed and no scoped row exists', async () => {
      prisma.notification_preferences.updateMany.mockResolvedValueOnce({
        count: 0,
      });

      await expect(service.getPreferences('u-1', 't-1')).rejects.toThrow(
        'Notification preferences could not be tenant-bound',
      );
      expect(prisma.notification_preferences.findFirst).toHaveBeenCalledTimes(
        2,
      );
    });

    it('returns the concurrently claimed row after losing the legacy claim race', async () => {
      const current = { id: 'pref-2', user_id: 'u-1', tenant_id: 't-1' };
      prisma.notification_preferences.updateMany.mockResolvedValueOnce({
        count: 0,
      });
      prisma.notification_preferences.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(current);

      await expect(service.getPreferences('u-1', 't-1')).resolves.toEqual(
        current,
      );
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
      expect(arg.where).toEqual({
        id: 'pref-1',
        user_id: 'u-1',
        tenant_id: 't-1',
      });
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
