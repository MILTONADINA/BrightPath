import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/**
 * Per-tenant daily meter for PAID AI invocations.
 *
 * Why this is not `resource_usage_logs`
 * -------------------------------------
 * The counter used to be "insert one resource_usage_logs row per call, then
 * COUNT today's rows". That table's live DDL
 * (supabase/migrations/20260610190000_wave_d_content.sql:111) declares
 *
 *     resource_id uuid NOT NULL REFERENCES public.shared_resources(id)
 *
 * and the writer passed the TENANT id as `resource_id`. Postgres rejected every
 * insert with a foreign-key violation, the caller swallowed the error, the
 * count therefore never advanced past 0, and `daily_limit` was unenforceable —
 * a tenant could bill unlimited Anthropic calls to the platform. The other
 * writer of that table (library-resources.service.ts `logUsage`) first resolves
 * a real `shared_resources.id`, which confirms the column's domain.
 *
 * Two further defects made a one-line FK repair insufficient:
 *  - COUNT-then-call-then-INSERT is a check-then-act race: N concurrent
 *    requests all read `used < limit` and all proceed.
 *  - A counter-store error failed OPEN, i.e. an outage silently removed the
 *    spend cap on a paid third-party API.
 *
 * The meter therefore lives in the generic `tenant_settings` key/value store
 * (the same table this module's AI settings already use, and the pattern
 * organization-dunning / security-settings / gdpr-consents follow) under its
 * own `setting_category`. That table's UNIQUE (tenant_id, setting_category)
 * index is live in the baseline migration, so a single guarded UPDATE is an
 * atomic reserve-or-refuse: the row lock serialises concurrent callers and the
 * affected-row count is the reservation verdict.
 *
 * Row shape: `{ "day": "YYYY-MM-DD", "count": <int>, "features": {...} }`.
 */
export const AI_USAGE_CATEGORY = 'ai_usage_daily';

/** The `daily_limit` window boundary in the tenant's configured timezone. */
export function tenantAiDayKey(
  prisma: PrismaService,
  tenantId: string,
  now: Date = new Date(),
): Promise<string> {
  return resolveTenantLocalDate(prisma, tenantId, now);
}

type RawExecutor = Pick<PrismaService, '$executeRaw'>;

/**
 * Reserve ONE unit of today's allowance BEFORE the paid provider call.
 *
 * @returns true when a unit was reserved, false when the tenant is already at
 *          `limit` for `day`. Throws only on a real store failure — the caller
 *          must translate that into a denial, never into an allowance.
 */
export async function reserveDailyAiUnit(
  prisma: RawExecutor,
  tenantId: string,
  limit: number,
  day: string,
): Promise<boolean> {
  // Guarded increment. The WHERE clause is the cap: the statement matches only
  // while the tenant is under `limit` for `day` (or the stored day has rolled
  // over), so two concurrent callers at limit-1 cannot both win — the second
  // waits on the row lock and then fails the predicate.
  const reserve = Prisma.sql`
    UPDATE tenant_settings
       SET settings = CASE
             WHEN settings->>'day' = ${day}::text
               THEN COALESCE(settings, '{}'::jsonb) || jsonb_build_object(
                      'count', COALESCE((settings->>'count')::int, 0) + 1)
             ELSE jsonb_build_object('day', ${day}::text, 'count', 1)
           END,
           updated_at = now()
     WHERE tenant_id = ${tenantId}::uuid
       AND setting_category = ${AI_USAGE_CATEGORY}
       AND (settings->>'day' IS DISTINCT FROM ${day}::text
            OR COALESCE((settings->>'count')::int, 0) < ${limit}::int)
  `;

  if ((await prisma.$executeRaw(reserve)) > 0) return true;

  // No meter row for this tenant yet — create today's row holding the first
  // unit. DO NOTHING (not DO UPDATE) so a concurrent creator cannot have its
  // count clobbered back to 1.
  const seed = Prisma.sql`
    INSERT INTO tenant_settings (tenant_id, setting_category, settings, created_at, updated_at)
    VALUES (${tenantId}::uuid, ${AI_USAGE_CATEGORY},
            jsonb_build_object('day', ${day}::text, 'count', 1), now(), now())
    ON CONFLICT (tenant_id, setting_category) DO NOTHING
  `;
  if ((await prisma.$executeRaw(seed)) > 0) return true;

  // Either the row existed and was already at the cap, or a concurrent request
  // seeded it between the two statements. Re-run the guarded increment once to
  // tell those apart; only a second refusal means the cap is genuinely reached.
  return (await prisma.$executeRaw(reserve)) > 0;
}

/**
 * Per-feature breakdown of today's reserved units (telemetry only — it replaces
 * the `metadata: { feature }` the old usage row carried). It NEVER touches
 * `count`: the unit was already reserved at the gate, so incrementing here
 * would double-charge the tenant. Scoped to today's row, so it is a no-op after
 * a day rollover and for uncapped tenants (limit <= 0 reserves nothing, hence
 * has no row).
 */
export async function tallyAiFeatureUse(
  prisma: RawExecutor,
  tenantId: string,
  feature: string,
  day: string,
): Promise<void> {
  await prisma.$executeRaw(Prisma.sql`
    UPDATE tenant_settings
       SET settings = COALESCE(settings, '{}'::jsonb) || jsonb_build_object(
             'features',
             COALESCE(settings->'features', '{}'::jsonb) || jsonb_build_object(
               ${feature}::text,
               COALESCE((settings->'features'->>${feature}::text)::int, 0) + 1)),
           updated_at = now()
     WHERE tenant_id = ${tenantId}::uuid
       AND setting_category = ${AI_USAGE_CATEGORY}
       AND settings->>'day' = ${day}::text
  `);
}
