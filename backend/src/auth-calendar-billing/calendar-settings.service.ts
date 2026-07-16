import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { setTenantSettingsKey } from '../organization/tenant-settings-merge.helper';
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
    // Atomic single-statement merge of ONLY settings.calendar (jsonb_set) so a
    // concurrent write to another settings sub-key (taxConfig/config/...) is
    // never clobbered by a stale read-modify-write. 0 rows = tenant not found.
    const affected = await setTenantSettingsKey(
      this.prisma,
      tenantId,
      'calendar',
      {
        weekend_days: overrides.weekend_days,
        work_week_start: overrides.work_week_start,
        academic_year_start_month: overrides.academic_year_start_month,
      },
    );
    if (affected === 0) return null;

    return this.read.getCalendarSettings(tenantId);
  }
}
