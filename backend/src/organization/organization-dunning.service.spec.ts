import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  OrganizationDunningService,
  DEFAULT_DUNNING_SETTINGS,
  DUNNING_SETTING_CATEGORY,
} from './organization-dunning.service';
import { DunningSettingsDto } from './dto/dunning-settings.dto';

describe('OrganizationDunningService', () => {
  let service: OrganizationDunningService;
  const prisma = {
    tenant_settings: { findUnique: jest.fn(), upsert: jest.fn() },
  };
  const valid: DunningSettingsDto = {
    enabled: true,
    firstReminderDays: 7,
    secondReminderDays: 14,
    finalNoticeDays: 21,
    autoSuspendDays: 30,
    emailEnabled: true,
    smsEnabled: false,
    inAppEnabled: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new OrganizationDunningService(prisma as any);
  });

  describe('getSettings', () => {
    it('rejects without tenant context', async () => {
      await expect(service.getSettings('')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('returns defaults when no row exists', async () => {
      prisma.tenant_settings.findUnique.mockResolvedValue(null);
      await expect(service.getSettings('t1')).resolves.toEqual(
        DEFAULT_DUNNING_SETTINGS,
      );
      expect(prisma.tenant_settings.findUnique).toHaveBeenCalledWith({
        where: {
          tenant_id_setting_category: {
            tenant_id: 't1',
            setting_category: DUNNING_SETTING_CATEGORY,
          },
        },
        select: { settings: true },
      });
    });

    it('returns persisted settings', async () => {
      prisma.tenant_settings.findUnique.mockResolvedValue({ settings: valid });
      await expect(service.getSettings('t1')).resolves.toEqual(valid);
    });

    it('fills missing/invalid fields from defaults', async () => {
      prisma.tenant_settings.findUnique.mockResolvedValue({
        settings: { firstReminderDays: 'oops', emailEnabled: 'nope' },
      });
      const res = await service.getSettings('t1');
      expect(res.firstReminderDays).toBe(
        DEFAULT_DUNNING_SETTINGS.firstReminderDays,
      );
      expect(res.emailEnabled).toBe(DEFAULT_DUNNING_SETTINGS.emailEnabled);
    });

    it('returns defaults when settings json is not an object', async () => {
      prisma.tenant_settings.findUnique.mockResolvedValue({ settings: 'x' });
      await expect(service.getSettings('t1')).resolves.toEqual(
        DEFAULT_DUNNING_SETTINGS,
      );
    });
  });

  describe('upsertSettings', () => {
    it('rejects without tenant context', async () => {
      await expect(service.upsertSettings('', valid)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('rejects non-increasing thresholds', async () => {
      await expect(
        service.upsertSettings('t1', { ...valid, secondReminderDays: 5 }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.tenant_settings.upsert).not.toHaveBeenCalled();
    });

    it('upserts and returns the dto on valid input', async () => {
      prisma.tenant_settings.upsert.mockResolvedValue({});
      const res = await service.upsertSettings('t1', valid);
      const arg = prisma.tenant_settings.upsert.mock.calls[0][0];
      expect(arg.where.tenant_id_setting_category).toEqual({
        tenant_id: 't1',
        setting_category: DUNNING_SETTING_CATEGORY,
      });
      expect(arg.create.tenant_id).toBe('t1');
      expect(arg.create.settings.firstReminderDays).toBe(7);
      expect(arg.update.settings.autoSuspendDays).toBe(30);
      expect(res).toEqual(valid);
    });
  });

  describe('getSettingsForCron', () => {
    it('returns persisted settings', async () => {
      prisma.tenant_settings.findUnique.mockResolvedValue({ settings: valid });
      await expect(service.getSettingsForCron('t1')).resolves.toEqual(valid);
    });

    it('propagates a settings read error so the cron skips this tenant', async () => {
      prisma.tenant_settings.findUnique.mockRejectedValue(new Error('db'));
      await expect(service.getSettingsForCron('t1')).rejects.toThrow('db');
    });

    it('uses defaults only after a successful not-found read', async () => {
      prisma.tenant_settings.findUnique.mockResolvedValue(null);
      await expect(service.getSettingsForCron('t1')).resolves.toEqual(
        DEFAULT_DUNNING_SETTINGS,
      );
    });

    it('preserves a stored disabled policy and its longer suspension delay', async () => {
      const disabled = { ...valid, enabled: false, autoSuspendDays: 45 };
      prisma.tenant_settings.findUnique.mockResolvedValue({
        settings: disabled,
      });
      await expect(service.getSettingsForCron('t1')).resolves.toEqual(disabled);
    });
  });

  describe('resolveCronChannels', () => {
    it('maps enabled channels (in-app -> push)', () => {
      expect(
        service.resolveCronChannels({
          emailEnabled: true,
          smsEnabled: true,
          inAppEnabled: true,
        }),
      ).toEqual(['email', 'sms', 'push']);
    });

    it('returns an empty list when all channels are off', () => {
      expect(
        service.resolveCronChannels({
          emailEnabled: false,
          smsEnabled: false,
          inAppEnabled: false,
        }),
      ).toEqual([]);
    });
  });
});
