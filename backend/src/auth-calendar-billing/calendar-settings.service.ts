import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AuthCalendarBillingService,
  CalendarSettingsResult,
} from './auth-calendar-billing.service';

/**
 * Calendar-settings write service.
 *
 * There is no dedicated `calendar_settings` table — the tenant's weekend days,
 * work-week start and academic-year start month are stored as overrides inside
 * the `tenants.settings.calendar` JSON blob. This service persists those three
 * fields while preserving the rest of the settings blob, then re-reads via the
 * shared read service so the response matches the GET shape exactly.
 *
 * Scoping is always by the JWT-resolved tenant id — never a body field.
 */
@Injectable()
export class CalendarSettingsWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly read: AuthCalendarBillingService,
  ) {}

  /** Resolve the caller's tenant id (delegates to the shared read service). */
  getTenantId(userId: string): Promise<string | null> {
    return this.read.getTenantId(userId);
  }

  /**
   * Write the calendar overrides into `tenants.settings.calendar`, leaving the
   * rest of the settings JSON untouched. Returns the freshly-read settings, or
   * null when the tenant cannot be resolved.
   */
  async saveCalendarSettings(
    tenantId: string | null,
    overrides: {
      weekend_days: number[];
      work_week_start: number;
      academic_year_start_month: number;
    },
  ): Promise<CalendarSettingsResult | null> {
    if (!tenantId) return null;
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });
    if (!tenant) return null;

    const base =
      tenant.settings && typeof tenant.settings === 'object'
        ? (tenant.settings as Record<string, unknown>)
        : {};
    const nextSettings = {
      ...base,
      calendar: {
        weekend_days: overrides.weekend_days,
        work_week_start: overrides.work_week_start,
        academic_year_start_month: overrides.academic_year_start_month,
      },
    };

    await this.prisma.tenants.update({
      where: { id: tenantId },
      data: { settings: nextSettings },
    });

    return this.read.getCalendarSettings(tenantId);
  }
}
