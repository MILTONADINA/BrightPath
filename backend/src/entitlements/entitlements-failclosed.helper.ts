import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { Entitlement } from './entitlements.service';

/**
 * R79 (MEDIUM — the paywall failed OPEN).
 *
 * `EntitlementsPlansService.getTenantEntitlements()` used to swallow ANY
 * Supabase RPC error and substitute a hardcoded all-enabled / unlimited
 * entitlement set. One transient RPC blip therefore switched the paywall OFF
 * for EVERY tenant and removed every quota cap, silently and product-wide
 * (`get_tenant_entitlements_v2` is not defined anywhere in
 * supabase/migrations, so that branch is not even hypothetical).
 *
 * Naively failing closed would turn a dependency blip into a total outage for
 * paying customers, so the policy is "resolve, never invent", in this order:
 *
 *  1. VERIFIED LAST-KNOWN-GOOD — the entitlement set the RPC itself returned
 *     for THIS tenant within the last 5 minutes, but only after the current
 *     subscription/plan fingerprint is proven unchanged. This preserves RPC-
 *     layered add-ons without replaying premium grants after a downgrade.
 *  2. PLAN-DERIVED — read the tenant's OWN subscription + plan_catalog.features
 *     over Prisma (the backend's own DB connection: a different dependency from
 *     the RPC). Grants exactly the plan the tenant pays for and nothing more,
 *     and only while the subscription is in an access-granting state (mirrors
 *     SubscriptionGuard so the two enforcement points cannot disagree).
 *  3. DENY — an empty entitlement set. An authorization input that cannot be
 *     resolved must deny: no gated feature is proven allowed, so none is
 *     granted. Baseline/free product surface is unaffected, because this list
 *     only drives plan gating (the endpoint is @SkipSubscription and still
 *     answers 200, so callers do not fall into their own error paths).
 *
 * Every degraded step is logged with the tenant id, so the failure is
 * observable instead of silent.
 */

/** How long a successful RPC result may be replayed as last-known-good. */
const LAST_KNOWN_GOOD_TTL_MS = 5 * 60 * 1000;

/** Bound the in-process map (mirrors SubscriptionGuard's memory cache cap). */
const MAX_CACHE_ENTRIES = 10_000;

/** Subscription statuses that grant access unconditionally (SubscriptionGuard). */
const ACCESS_GRANTING_STATUSES = new Set(['active', 'trial', 'trialing']);

/** Platform-fixed past_due grace window, identical to SubscriptionGuard. */
const MAX_PAST_DUE_GRACE_DAYS = 14;

interface CachedEntitlements {
  value: Entitlement[];
  fetchedAt: number;
  sourceVersion: EntitlementSourceVersion;
}

export interface EntitlementSourceVersion {
  planId: string | null;
  status: string;
  subscriptionUpdatedAt: string | null;
  currentPeriodEnd: string | null;
  planUpdatedAt: string | null;
  planFeaturesHash: string;
}

export interface EntitlementSourceRecord {
  plan_id: string | null;
  status: string;
  updated_at: Date | null;
  current_period_end: Date | null;
  plan_catalog: {
    updated_at: Date | null;
    features: unknown;
  } | null;
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(
      ([a], [b]) => a.localeCompare(b),
    );
    return `{${entries
      .map(([key, nested]) => `${JSON.stringify(key)}:${stableJson(nested)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}

export function entitlementSourceVersion(
  source: EntitlementSourceRecord,
): EntitlementSourceVersion {
  return {
    planId: source.plan_id,
    status: source.status,
    subscriptionUpdatedAt: source.updated_at?.toISOString() ?? null,
    currentPeriodEnd: source.current_period_end?.toISOString() ?? null,
    planUpdatedAt: source.plan_catalog?.updated_at?.toISOString() ?? null,
    planFeaturesHash: createHash('sha256')
      .update(stableJson(source.plan_catalog?.features ?? null))
      .digest('hex'),
  };
}

function sameSourceVersion(
  left: EntitlementSourceVersion,
  right: EntitlementSourceVersion,
): boolean {
  return (
    left.planId === right.planId &&
    left.status === right.status &&
    left.subscriptionUpdatedAt === right.subscriptionUpdatedAt &&
    left.currentPeriodEnd === right.currentPeriodEnd &&
    left.planUpdatedAt === right.planUpdatedAt &&
    left.planFeaturesHash === right.planFeaturesHash
  );
}

/**
 * Short-TTL, in-process last-known-good store. Deliberately NOT the shared
 * CacheService: this must keep working when the external dependencies are the
 * thing that is broken, and wiring a new provider would require editing the
 * entitlements module.
 */
export class LastKnownGoodEntitlements {
  private readonly entries = new Map<string, CachedEntitlements>();

  set(
    tenantId: string,
    value: Entitlement[],
    sourceVersion: EntitlementSourceVersion,
  ): void {
    this.entries.set(tenantId, {
      value,
      fetchedAt: Date.now(),
      sourceVersion,
    });
    if (this.entries.size > MAX_CACHE_ENTRIES) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
  }

  get(
    tenantId: string,
    sourceVersion: EntitlementSourceVersion,
  ): Entitlement[] | null {
    const entry = this.entries.get(tenantId);
    if (!entry) return null;
    if (Date.now() - entry.fetchedAt > LAST_KNOWN_GOOD_TTL_MS) {
      this.entries.delete(tenantId);
      return null;
    }
    if (!sameSourceVersion(entry.sourceVersion, sourceVersion)) return null;
    return entry.value;
  }

  clear(): void {
    this.entries.clear();
  }
}

export const lastKnownGoodEntitlements = new LastKnownGoodEntitlements();

/**
 * Resolve the canonical entitlement set from contracts present in the applied
 * schema. The former get_tenant_entitlements_v2 RPC exists nowhere, so calling
 * it first could only add a guaranteed failure before this authoritative read.
 */
export async function resolveAppliedEntitlements(
  prisma: PrismaService,
  tenantId: string,
  logger: Logger,
): Promise<Entitlement[]> {
  try {
    const subscription = await prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      select: {
        plan_id: true,
        status: true,
        updated_at: true,
        current_period_end: true,
        plan_catalog: { select: { features: true, updated_at: true } },
      },
    });
    if (
      !subscription ||
      !subscriptionGrantsAccess(
        subscription.status,
        subscription.current_period_end ?? null,
      ) ||
      !subscription.plan_catalog
    ) {
      return [];
    }
    return planFeaturesToEntitlements(subscription.plan_catalog.features);
  } catch (error) {
    logger.error(
      `Entitlements unavailable for tenant ${tenantId}: applied subscription lookup failed (${(error as Error)?.message ?? String(error)}).`,
    );
    throw new ServiceUnavailableException(
      'Entitlements could not be resolved; retry the request',
      { cause: error },
    );
  }
}

/**
 * Does this subscription state grant product access at all?
 *
 * Mirrors SubscriptionGuard EXACTLY (active/trial/trialing; past_due inside the
 * 14-day platform grace only when a paid-period end proves it; cancelled until
 * the paid period actually ends). Diverging would deny a
 * tenant the guard just let through — over-blocking a customer who has paid.
 */
export function subscriptionGrantsAccess(
  status: string,
  currentPeriodEnd: Date | null,
  now: Date = new Date(),
): boolean {
  if (ACCESS_GRANTING_STATUSES.has(status)) return true;
  if (status === 'past_due') {
    if (!currentPeriodEnd) return false;
    const daysPastDue =
      (now.getTime() - currentPeriodEnd.getTime()) / 86_400_000;
    return daysPastDue <= MAX_PAST_DUE_GRACE_DAYS;
  }
  if (status === 'cancelled') {
    return !!currentPeriodEnd && currentPeriodEnd.getTime() > now.getTime();
  }
  return false;
}

/**
 * A numeric limit that arrives as a JSON STRING must stay a limit. Treating
 * "500" as a truthy flag would set limit_value:null — i.e. silently promote a
 * capped feature to UNLIMITED, which is exactly the over-grant this fix exists
 * to prevent.
 */
function toFiniteNumber(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Map `plan_catalog.features` (JSONB, `Json?` in schema.prisma) to the
 * Entitlement shape, using the same interpretation `getPlanFeatures()` already
 * applies to this exact column (number => limit, otherwise a flag) so the two
 * readers cannot disagree about what a plan includes.
 */
export function planFeaturesToEntitlements(features: unknown): Entitlement[] {
  if (!features || typeof features !== 'object' || Array.isArray(features)) {
    return [];
  }
  return Object.entries(features as Record<string, unknown>).map(
    ([featureKey, raw]) => {
      const numeric = toFiniteNumber(raw);
      if (numeric !== null) {
        return {
          feature_key: featureKey,
          is_enabled: numeric > 0,
          limit_value: numeric,
        };
      }
      return {
        feature_key: featureKey,
        is_enabled: isEnabledFlag(raw),
        limit_value: null,
      };
    },
  );
}

/** Non-numeric feature values: falsy strings must not read as "enabled". */
function isEnabledFlag(raw: unknown): boolean {
  if (typeof raw === 'string') {
    const lowered = raw.trim().toLowerCase();
    return !['', 'false', 'no', 'off', 'null'].includes(lowered);
  }
  return Boolean(raw);
}

/**
 * Resolve entitlements when the authoritative RPC could not answer.
 * Never returns more than the tenant's real plan; returns [] (deny) when the
 * tenant's entitlement cannot be resolved at all.
 */
export async function resolveEntitlementsFallback(
  prisma: PrismaService,
  tenantId: string,
  logger: Logger,
): Promise<Entitlement[]> {
  try {
    const subscription = await prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      select: {
        plan_id: true,
        status: true,
        updated_at: true,
        current_period_end: true,
        plan_catalog: { select: { features: true, updated_at: true } },
      },
    });

    if (!subscription) {
      logger.error(
        `Entitlements DENIED for tenant ${tenantId}: entitlement RPC unavailable and no tenant_subscription row exists — cannot prove any gated feature is allowed.`,
      );
      return [];
    }

    if (
      !subscriptionGrantsAccess(
        subscription.status,
        subscription.current_period_end ?? null,
      )
    ) {
      logger.error(
        `Entitlements DENIED for tenant ${tenantId}: entitlement RPC unavailable and subscription status="${subscription.status}" does not grant access.`,
      );
      return [];
    }

    if (!subscription.plan_catalog) {
      logger.error(
        `Entitlements DENIED for tenant ${tenantId}: entitlement RPC unavailable and the subscription has no plan relation.`,
      );
      return [];
    }

    const cached = lastKnownGoodEntitlements.get(
      tenantId,
      entitlementSourceVersion(subscription),
    );
    if (cached) {
      logger.warn(
        `Entitlements for tenant ${tenantId}: serving VERIFIED LAST-KNOWN-GOOD set (${cached.length} features) while the entitlement RPC is unavailable.`,
      );
      return cached;
    }

    const derived = planFeaturesToEntitlements(
      subscription.plan_catalog.features,
    );
    if (derived.length === 0) {
      logger.error(
        `Entitlements DENIED for tenant ${tenantId}: entitlement RPC unavailable and the subscribed plan defines no features.`,
      );
      return [];
    }

    logger.warn(
      `Entitlements for tenant ${tenantId}: entitlement RPC unavailable — serving PLAN-DERIVED set (${derived.length} features) from tenant_subscription/plan_catalog.`,
    );
    return derived;
  } catch (error) {
    logger.error(
      `Entitlements DENIED for tenant ${tenantId}: entitlement fallback lookup failed (${(error as Error)?.message ?? String(error)}).`,
    );
    throw new ServiceUnavailableException(
      'Entitlements could not be resolved; retry the request',
      { cause: error },
    );
  }
}
