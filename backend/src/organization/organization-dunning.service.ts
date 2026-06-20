import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DunningSettingsDto } from './dto/dunning-settings.dto';

/** setting_category key used in the generic tenant_settings table. */
export const DUNNING_SETTING_CATEGORY = 'dunning';

/**
 * Platform defaults used when a tenant has never configured dunning. These
 * mirror the historical hardcoded cron thresholds so behaviour is unchanged
 * for tenants that never touch the settings card.
 */
export const DEFAULT_DUNNING_SETTINGS: DunningSettingsDto = {
  enabled: true,
  firstReminderDays: 3,
  secondReminderDays: 5,
  finalNoticeDays: 7,
  autoSuspendDays: 14,
  emailEnabled: true,
  smsEnabled: false,
  inAppEnabled: true,
};

/**
 * Per-tenant dunning (automatic payment-reminder) settings, persisted in the
 * generic `tenant_settings` table under setting_category = 'dunning'. No new
 * table is introduced — the table already exists with a
 * @@unique([tenant_id, setting_category]) constraint.
 *
 * tenant_id is always supplied by the controller from the JWT, never the body.
 */
@Injectable()
export class OrganizationDunningService {
  constructor(private readonly prisma: PrismaService) {}

  /** Read the caller tenant's dunning settings, falling back to defaults. */
  async getSettings(tenantId: string): Promise<DunningSettingsDto> {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const row = await this.prisma.tenant_settings.findUnique({
      where: {
        tenant_id_setting_category: {
          tenant_id: tenantId,
          setting_category: DUNNING_SETTING_CATEGORY,
        },
      },
      select: { settings: true },
    });

    return this.coerce(row?.settings);
  }

  /** Upsert the caller tenant's dunning settings after validating ordering. */
  async upsertSettings(
    tenantId: string,
    dto: DunningSettingsDto,
  ): Promise<DunningSettingsDto> {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    this.assertIncreasing(dto);

    const settings = this.toJson(dto);
    const now = new Date();

    await this.prisma.tenant_settings.upsert({
      where: {
        tenant_id_setting_category: {
          tenant_id: tenantId,
          setting_category: DUNNING_SETTING_CATEGORY,
        },
      },
      create: {
        tenant_id: tenantId,
        setting_category: DUNNING_SETTING_CATEGORY,
        settings,
      },
      update: { settings, updated_at: now },
    });

    return dto;
  }

  /**
   * Reader used by the subscription-lifecycle cron. Tolerant of any read error
   * (e.g. a partially-mocked prisma in tests) — always resolves to a usable
   * config, never throws, so a single tenant's bad row can't break the sweep.
   */
  async getSettingsForCron(tenantId: string): Promise<DunningSettingsDto> {
    try {
      const row = await this.prisma.tenant_settings?.findUnique?.({
        where: {
          tenant_id_setting_category: {
            tenant_id: tenantId,
            setting_category: DUNNING_SETTING_CATEGORY,
          },
        },
        select: { settings: true },
      });
      return this.coerce(row?.settings);
    } catch {
      return { ...DEFAULT_DUNNING_SETTINGS };
    }
  }

  /**
   * Map a tenant's enabled notification channels onto the delivery channels the
   * notification service understands. In-app maps to push. Used by the dunning
   * cron to honour the per-tenant channel configuration.
   */
  resolveCronChannels(cfg: {
    emailEnabled: boolean;
    smsEnabled: boolean;
    inAppEnabled: boolean;
  }): ('push' | 'email' | 'sms')[] {
    const channels: ('push' | 'email' | 'sms')[] = [];
    if (cfg.emailEnabled) channels.push('email');
    if (cfg.smsEnabled) channels.push('sms');
    if (cfg.inAppEnabled) channels.push('push');
    return channels;
  }

  /** The day thresholds must strictly increase for escalation to work. */
  private assertIncreasing(dto: DunningSettingsDto): void {
    const ordered =
      dto.firstReminderDays < dto.secondReminderDays &&
      dto.secondReminderDays < dto.finalNoticeDays &&
      dto.finalNoticeDays < dto.autoSuspendDays;
    if (!ordered) {
      throw new BadRequestException(
        'Reminder days must strictly increase: first < second < final < auto-suspend',
      );
    }
  }

  /** Normalise a JSON column value into a fully-populated settings object. */
  private coerce(raw: unknown): DunningSettingsDto {
    if (!raw || typeof raw !== 'object') {
      return { ...DEFAULT_DUNNING_SETTINGS };
    }
    const r = raw as Record<string, unknown>;
    const num = (key: keyof DunningSettingsDto): number => {
      const v = r[key];
      return typeof v === 'number' && Number.isFinite(v)
        ? v
        : (DEFAULT_DUNNING_SETTINGS[key] as number);
    };
    const bool = (key: keyof DunningSettingsDto): boolean => {
      const v = r[key];
      return typeof v === 'boolean'
        ? v
        : (DEFAULT_DUNNING_SETTINGS[key] as boolean);
    };
    return {
      enabled: bool('enabled'),
      firstReminderDays: num('firstReminderDays'),
      secondReminderDays: num('secondReminderDays'),
      finalNoticeDays: num('finalNoticeDays'),
      autoSuspendDays: num('autoSuspendDays'),
      emailEnabled: bool('emailEnabled'),
      smsEnabled: bool('smsEnabled'),
      inAppEnabled: bool('inAppEnabled'),
    };
  }

  /** Serialise the DTO into a plain JSON object for the Prisma Json column. */
  private toJson(dto: DunningSettingsDto): Record<string, number | boolean> {
    return {
      enabled: dto.enabled,
      firstReminderDays: dto.firstReminderDays,
      secondReminderDays: dto.secondReminderDays,
      finalNoticeDays: dto.finalNoticeDays,
      autoSuspendDays: dto.autoSuspendDays,
      emailEnabled: dto.emailEnabled,
      smsEnabled: dto.smsEnabled,
      inAppEnabled: dto.inAppEnabled,
    };
  }
}
