import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// One paid AI invocation is recorded as a resource_usage_logs row with this
// action; the daily-limit counter reads back today's rows for the tenant.
const AI_USAGE_ACTION = 'ai_invocation';

export type AiFeatureToggle =
  | 'message_suggestions_enabled'
  | 'homework_generation_enabled'
  | 'translation_enabled';

// Start of the current UTC calendar day — the daily_limit window boundary.
function startOfUtcDay(): Date {
  const n = new Date();
  return new Date(
    Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()),
  );
}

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
   * The usage read fails OPEN — a counter-store error must never break a
   * feature that is otherwise enabled and under budget.
   */
  async assertAllowed(
    tenantId: string,
    feature: AiFeatureToggle,
  ): Promise<void> {
    // FAIL CLOSED on an unresolvable tenant. `profiles.tenant_id` is nullable
    // (`String? @db.Uuid`), and AiController passes `req.user?.tenant_id ?? ''`,
    // so a principal with no profile tenant arrives here with ''. This used to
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
    if (limit <= 0) return;
    let used: number;
    try {
      used = await this.prisma.resource_usage_logs.count({
        where: {
          tenant_id: tenant,
          action: AI_USAGE_ACTION,
          created_at: { gte: startOfUtcDay() },
        },
      });
    } catch (e) {
      this.logger.warn(`AI daily-limit count failed (fail-open): ${String(e)}`);
      return;
    }
    if (used >= limit) {
      throw new HttpException(
        {
          code: 'AI_DAILY_LIMIT_REACHED',
          message: `Your organization's daily AI limit (${limit}) has been reached. Try again tomorrow.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * Record one paid AI invocation for the tenant's daily counter. Best-effort:
   * a write failure must never fail the already-served response, and the row
   * carries no user_id (the cap is tenant-scoped, not per-user).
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
      await this.prisma.resource_usage_logs.create({
        data: {
          tenant_id: tenant,
          resource_id: tenant,
          action: AI_USAGE_ACTION,
          metadata: { feature },
        },
      });
    } catch (e) {
      this.logger.warn(`AI usage record failed (ignored): ${String(e)}`);
    }
  }

  async getSettings(tenantId: string): Promise<AISettings | null> {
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
      `,
    );
  }
}
