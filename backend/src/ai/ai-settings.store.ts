import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import {
  reserveDailyAiUnit,
  tallyAiFeatureUse,
  tenantAiDayKey,
} from './ai-usage-meter.helper';
import { tenantLocalMonthInstantBounds } from '../common/tenant-timezone.util';
import { reserveAiPlanUnit } from './ai-plan-entitlement-reservation.helper';

export type AiFeatureToggle =
  | 'message_suggestions_enabled'
  | 'homework_generation_enabled'
  | 'translation_enabled';

export interface AISettings {
  id: string;
  tenant_id: string;
  templates_enabled: boolean;
  message_suggestions_enabled: boolean;
  homework_generation_enabled: boolean;
  translation_enabled: boolean;
  daily_limit: number;
  created_at: Date | null;
  updated_at: Date | null;
}

/**
 * Persistence for per-tenant AI feature settings (stored under the
 * `ai_settings` category of `tenant_settings`). Extracted verbatim from
 * AiService to honour the god-files limit; behaviour and error codes
 * (404 on update of missing settings) are unchanged.
 */
export class AiSettingsStore {
  private readonly logger = new Logger(AiSettingsStore.name);
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Gate a paid AI invocation before it is made:
   *  (0) 403 AI_TENANT_UNRESOLVED when the caller has no resolvable tenant.
   *      Both gates below are per-tenant rows; with no tenant there is no
   *      toggle to read and no counter to bill, so the ONLY safe answer is
   *      "deny" — see the fail-closed note on the guard clause.
   *  (1) 403 AI_FEATURE_DISABLED when the tenant explicitly disabled this
   *      feature (absent settings default to enabled), and
   *  (2) 429 AI_DAILY_LIMIT_REACHED once the tenant has used its configured
   *      daily_limit (default 100; <=0 means uncapped) of invocations today.
   *
   * The daily unit is RESERVED here, before the provider call, by one guarded
   * UPDATE (see ai-usage-meter.helper.ts). It used to be counted with a
   * COUNT-then-call-then-INSERT sequence whose INSERT violated a live foreign
   * key on every call, so the count never advanced and the cap never fired;
   * the same sequence also let N concurrent callers pass one check-then-act
   * window. A reservation that cannot be established fails CLOSED (503) — a
   * counter-store outage must not silently remove the spend cap on a paid
   * third-party API. An attempt that reserves a unit and then fails at the
   * provider keeps that unit: an unbounded retry loop is not free.
   */
  async assertAllowed(
    tenantId: string,
    feature: AiFeatureToggle,
    planFeatureKey: string,
  ): Promise<void> {
    // FAIL CLOSED on an unresolvable tenant. `profiles.tenant_id` is nullable
    // (`String? @db.Uuid`). AiController now refuses such a caller at the
    // boundary (requireTenantId); this check remains as defence in depth for
    // other callers. A principal with no profile tenant used to arrive here
    // with '' and this used to
    // `return` — skipping BOTH the feature toggle AND the daily spend cap — so
    // such a caller could bill unlimited paid Anthropic invocations to the
    // platform with nothing recorded against any tenant. There is no legitimate
    // tenant-less caller of these endpoints: every AI route is gated on a
    // tenant-bound role (admin/principal/teacher/hod) and no platform-admin
    // console path calls them. An unmeterable invocation is refused, loudly.
    const tenant = typeof tenantId === 'string' ? tenantId.trim() : '';
    if (!tenant) {
      this.logger.warn(
        `AI invocation DENIED (fail-closed): unresolved tenant context for ` +
          `feature=${feature}. The caller has no profiles.tenant_id, so the ` +
          `feature toggle and daily_limit cannot be evaluated and the paid ` +
          `call cannot be metered.`,
      );
      throw new ForbiddenException({
        code: 'AI_TENANT_UNRESOLVED',
        message:
          'Your account is not linked to an organization, so AI features are unavailable. Contact your administrator.',
      });
    }
    const settings = await this.getSettings(tenant);
    if (settings && settings[feature] === false) {
      throw new ForbiddenException({
        code: 'AI_FEATURE_DISABLED',
        message: 'This AI feature is disabled for your organization.',
      });
    }
    const limit = settings?.daily_limit ?? 100;
    const day = await tenantAiDayKey(this.prisma, tenant);
    const { periodStart, periodEnd } = await tenantLocalMonthInstantBounds(
      this.prisma,
      tenant,
    );
    try {
      await this.prisma.$transaction(async (tx) => {
        const plan = await reserveAiPlanUnit(
          tx,
          tenant,
          planFeatureKey,
          periodStart,
          periodEnd,
        );
        if (!plan.entitled) {
          throw new ForbiddenException({
            code: 'AI_PLAN_NOT_ENTITLED',
            message: 'Your subscription does not include this AI feature.',
          });
        }
        if (!plan.reserved) {
          throw new HttpException(
            {
              code: 'AI_PLAN_QUOTA_REACHED',
              message: `Your plan's ${planFeatureKey} quota has been reached.`,
            },
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
        if (limit > 0 && !(await reserveDailyAiUnit(tx, tenant, limit, day))) {
          throw new HttpException(
            {
              code: 'AI_DAILY_LIMIT_REACHED',
              message: `Your organization's daily AI limit (${limit}) has been reached. Try again tomorrow.`,
            },
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
      });
    } catch (e) {
      if (e instanceof HttpException) throw e;
      // FAIL CLOSED: with no reservation the paid call is unmeterable, which is
      // precisely the state that let the cap be bypassed indefinitely.
      this.logger.error(
        `AI plan/daily reservation FAILED for tenant ${tenant} ` +
          `(feature=${feature}, planFeature=${planFeatureKey}); ` +
          `denying the paid call: ${String(e)}`,
      );
      throw new ServiceUnavailableException({
        code: 'AI_USAGE_METER_UNAVAILABLE',
        message:
          'AI usage metering is temporarily unavailable, so AI features are paused. Please try again shortly.',
      });
    }
  }

  /**
   * Attribute one served invocation to its feature, for the tenant's daily
   * breakdown. The billable unit itself was ALREADY reserved by assertAllowed
   * before the provider was called — this must never increment `count` again or
   * the tenant is charged twice for one call. Best-effort: a tally write
   * failure must never fail the already-served response.
   */
  async recordInvocation(
    tenantId: string,
    feature: AiFeatureToggle,
  ): Promise<void> {
    const tenant = typeof tenantId === 'string' ? tenantId.trim() : '';
    if (!tenant) {
      // Unreachable via the service paths (assertAllowed already denied an
      // unresolved tenant above), but a silently-unmetered paid call is
      // exactly the hole this fix closes — so if it ever happens, say so.
      this.logger.warn(
        `AI invocation NOT metered: no tenant context (feature=${feature}).`,
      );
      return;
    }
    try {
      await tallyAiFeatureUse(
        this.prisma,
        tenant,
        feature,
        await tenantAiDayKey(this.prisma, tenant),
      );
    } catch (e) {
      this.logger.warn(`AI usage record failed (ignored): ${String(e)}`);
    }
  }

  async getSettings(tenantId: string): Promise<AISettings | null> {
    // INV-TENANCY-001: Prisma drops an undefined filter, which would read any
    // tenant's row. Refuse before the query (ensureSettings reads through here).
    requireTenantId(tenantId);
    const record = await this.prisma.tenant_settings.findFirst({
      where: { tenant_id: tenantId, setting_category: 'ai_settings' },
    });

    if (!record) return null;

    const data = record.settings as Record<string, unknown>;
    return {
      id: record.id,
      tenant_id: tenantId,
      templates_enabled: Boolean(data?.templates_enabled ?? true),
      message_suggestions_enabled: Boolean(
        data?.message_suggestions_enabled ?? true,
      ),
      homework_generation_enabled: Boolean(
        data?.homework_generation_enabled ?? true,
      ),
      translation_enabled: Boolean(data?.translation_enabled ?? true),
      daily_limit: Number(data?.daily_limit ?? 100),
      created_at: record.created_at,
      updated_at: record.updated_at,
    };
  }

  async ensureSettings(tenantId: string): Promise<AISettings> {
    const existing = await this.getSettings(tenantId);
    if (existing) return existing;

    const defaultSettings = {
      templates_enabled: true,
      message_suggestions_enabled: true,
      homework_generation_enabled: true,
      translation_enabled: true,
      daily_limit: 100,
    };

    const created = await this.prisma.tenant_settings.create({
      data: {
        tenant_id: tenantId,
        setting_category: 'ai_settings',
        settings: defaultSettings,
      },
    });

    return {
      id: created.id,
      tenant_id: tenantId,
      ...defaultSettings,
      created_at: created.created_at,
      updated_at: created.updated_at,
    };
  }

  async updateSettings(
    tenantId: string,
    updates: Partial<AISettings>,
  ): Promise<void> {
    requireTenantId(tenantId);
    const existing = await this.prisma.tenant_settings.findFirst({
      where: { tenant_id: tenantId, setting_category: 'ai_settings' },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('AI settings not found');
    }

    // Atomic top-level shallow merge (`||`, right operand wins per key) in a
    // single UPDATE. Previously this read the whole `settings` blob, merged
    // `{ ...current, ...updates }` in JS, then wrote the full blob back — so two
    // concurrent partial PATCHes (e.g. one flipping translation_enabled, another
    // flipping templates_enabled) would clobber each other and one toggle
    // silently reverted. Merging against the CURRENT column value in SQL touches
    // only the patched keys, so concurrent writers to other keys are preserved.
    // `updates` is the whitelisted DTO (ValidationPipe strips unknown keys),
    // bound as a `::jsonb` parameter; the row id is bound as `::uuid`.
    await this.prisma.$executeRaw(
      Prisma.sql`
        UPDATE tenant_settings
        SET settings = COALESCE(settings, '{}'::jsonb) || ${JSON.stringify(
          updates,
        )}::jsonb,
            updated_at = now()
        WHERE id = ${existing.id}::uuid
          AND tenant_id = ${tenantId}::uuid
          AND setting_category = 'ai_settings'
      `,
    );
  }
}
