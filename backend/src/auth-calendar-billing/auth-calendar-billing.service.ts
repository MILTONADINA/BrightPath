import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Shape returned by GET /calendar/settings — matches the portal
 * `CalendarSettings` interface exactly.
 */
export interface CalendarSettingsResult {
  id: string;
  tenant_id: string;
  country_code: string;
  weekend_days: number[];
  work_week_start: number;
  academic_year_start_month: number;
  created_at: string;
  updated_at: string;
}

/**
 * Shape returned by GET /billing/tenant-plans/active — matches the portal
 * `PlanInstance` interface (settings/core.ts) exactly.
 */
export interface ActivePlanInstanceResult {
  id: string;
  tenant_id: string;
  status: string;
  cadence: string;
  monthly_price: string;
  annual_price?: string;
  /**
   * The TENANT's billing currency (`tenants.currency`, `VarChar(3)` default
   * 'KES'). `plan_definitions` has no currency column, so the portal had
   * nothing to label the price with and printed a "KES" literal for all 54
   * markets.
   */
  currency: string;
  start_date: string;
  end_date?: string;
  expires_at?: string;
  template_snapshot?: Record<string, unknown>;
  template?: { name?: string };
}

/**
 * Read service backing auth-context, calendar-settings and active-plan lookups.
 * All reads are scoped by the tenant resolved from the JWT (never the body).
 */
@Injectable()
export class AuthCalendarBillingService {
  private readonly logger = new Logger(AuthCalendarBillingService.name);

  constructor(private readonly prisma: PrismaService) {}

  private exactPrice(value: Prisma.Decimal | string | number): string {
    return new Prisma.Decimal(value).toFixed(2);
  }

  /** Resolve the caller's tenant id from their profile row. */
  async getTenantId(userId: string): Promise<string | null> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  /**
   * Tier name for a plan id. Called globally by the portal entitlements context
   * for the tenant's active plan, so it stays unrestricted (any authenticated
   * user) and returns null for an unknown plan rather than throwing.
   */
  async getPlanTier(planId: string): Promise<{ tier_name: string } | null> {
    const plan = await this.prisma.plan_catalog.findUnique({
      where: { id: planId },
      select: { name: true },
    });
    return plan ? { tier_name: plan.name } : null;
  }

  /**
   * Calendar settings for the tenant. There is no dedicated calendar_settings
   * table, so settings are derived from the tenant's country and any overrides
   * stored in tenants.settings.calendar. Returns null when the tenant cannot
   * be resolved so the portal falls back to its own defaults.
   */
  async getCalendarSettings(
    tenantId: string | null,
  ): Promise<CalendarSettingsResult | null> {
    if (!tenantId) return null;
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        country_code: true,
        settings: true,
        created_at: true,
        updated_at: true,
      },
    });
    if (!tenant) return null;

    const cal = this.extractCalendarOverrides(tenant.settings);
    const preset =
      cal.academic_year_start_month === undefined
        ? await this.prisma.country_presets.findUnique({
            where: { id: tenant.country_code },
            select: { academic_year_start: true },
          })
        : null;
    return {
      id: tenant.id,
      tenant_id: tenant.id,
      country_code: tenant.country_code,
      weekend_days: cal.weekend_days ?? [0, 6],
      work_week_start: cal.work_week_start ?? 1,
      academic_year_start_month:
        cal.academic_year_start_month ?? preset?.academic_year_start ?? 1,
      created_at: tenant.created_at.toISOString(),
      updated_at: tenant.updated_at.toISOString(),
    };
  }

  /** Pull calendar overrides out of the tenants.settings JSON blob. */
  private extractCalendarOverrides(settings: unknown): {
    weekend_days?: number[];
    work_week_start?: number;
    academic_year_start_month?: number;
  } {
    if (!settings || typeof settings !== 'object') return {};
    const cal = (settings as Record<string, unknown>).calendar;
    if (!cal || typeof cal !== 'object') return {};
    const c = cal as Record<string, unknown>;
    return {
      weekend_days: Array.isArray(c.weekend_days)
        ? (c.weekend_days as number[])
        : undefined,
      work_week_start:
        typeof c.work_week_start === 'number' ? c.work_week_start : undefined,
      academic_year_start_month:
        typeof c.academic_year_start_month === 'number'
          ? c.academic_year_start_month
          : undefined,
    };
  }

  /**
   * The tenant's active plan instance, mapped to the portal PlanInstance shape.
   * Pricing/name are pulled from the linked plan_definitions row. Returns null
   * when the tenant is unknown or has no active plan instance.
   */
  async getActivePlanInstance(
    tenantId: string | null,
  ): Promise<ActivePlanInstanceResult | null> {
    if (!tenantId) return null;
    const instance = await this.prisma.plan_instances.findFirst({
      where: { tenant_id: tenantId, status: 'active' },
      orderBy: { started_at: 'desc' },
    });
    if (!instance) return null;

    const definition = instance.plan_definition_id
      ? await this.prisma.plan_definitions.findUnique({
          where: { id: instance.plan_definition_id },
          select: { name: true, monthly_price: true, yearly_price: true },
        })
      : null;
    // plan_definitions carries the amounts but no unit; the tenant carries the
    // unit. Same read owner-invoice.helper.ts already does.
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { currency: true },
    });

    return {
      id: instance.id,
      tenant_id: instance.tenant_id,
      status: instance.status ?? 'active',
      cadence: instance.billing_cycle ?? 'monthly',
      monthly_price: definition
        ? this.exactPrice(definition.monthly_price)
        : '0.00',
      annual_price: definition
        ? this.exactPrice(definition.yearly_price)
        : undefined,
      // A stored NULL is a legacy row from before the column had a default.
      currency: tenant?.currency ?? 'KES',
      start_date: (instance.started_at ?? instance.created_at ?? new Date())
        .toISOString()
        .slice(0, 10),
      end_date: instance.next_billing_date
        ? instance.next_billing_date.toISOString().slice(0, 10)
        : undefined,
      expires_at: instance.expires_at?.toISOString(),
      template: definition?.name ? { name: definition.name } : undefined,
    };
  }
}
