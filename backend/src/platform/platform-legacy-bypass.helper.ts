import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 36 (US-36.2, FR-006/007/011/012/021/022/024): the legacy platform
 * writes that bypassed the catalogued lifecycle operations are retired. Each
 * refusal is a typed 410 whose details name the operation that now owns the
 * effect, so a stale client learns where to go instead of silently writing.
 */
export const LEGACY_REPLACEMENTS = {
  subscription: 'POST /platform/tenants/:tenantId/subscriptions',
  trial: 'POST /platform/tenants/:tenantId/trials',
  domain: 'POST /platform/tenants/:tenantId/domain-claims',
  restrict: 'POST /platform/tenants/:tenantId/restrictions',
  lift: 'POST /platform/tenants/:tenantId/restrictions/:restrictionId/lift',
  slug: 'POST /platform/tenants/:tenantId/slug-claims',
} as const;

/** The only tenant fields PATCH /platform/tenants/:id may still write. */
export interface PlatformTenantUpdateInput {
  name?: string;
  country_code?: string;
}

export function legacyOperationRetired(
  operation: string,
  replacements: readonly string[],
): DomainException {
  return new DomainException(
    ErrorCode.PLATFORM_LEGACY_OPERATION_RETIRED,
    `${operation} is retired; use the catalogued lifecycle operation instead`,
    { operation, replacements: [...replacements] },
  );
}

/**
 * Defence in depth behind the DTO (which omits these fields, so the global
 * forbidNonWhitelisted pipe already answers 400): any in-process caller that
 * passes domain, status, is_active, slug or a plan tier to the tenant update
 * is refused.
 */
export function assertNoRetiredTenantFields(
  raw: Record<string, unknown>,
): void {
  if (raw.domain !== undefined || raw.custom_domain !== undefined) {
    throw legacyOperationRetired('PATCH tenant domain', [
      LEGACY_REPLACEMENTS.domain,
    ]);
  }
  if (raw.status !== undefined || raw.is_active !== undefined) {
    throw legacyOperationRetired('PATCH tenant status', [
      LEGACY_REPLACEMENTS.restrict,
      LEGACY_REPLACEMENTS.lift,
    ]);
  }
  if (raw.slug !== undefined) {
    throw legacyOperationRetired('PATCH tenant slug', [
      LEGACY_REPLACEMENTS.slug,
    ]);
  }
  if (raw.subscription_tier !== undefined || raw.tier !== undefined) {
    throw legacyOperationRetired('Tenant plan tier write', [
      LEGACY_REPLACEMENTS.subscription,
      LEGACY_REPLACEMENTS.trial,
    ]);
  }
}

/** POST /platform/tenants/:tenantId/subscription (status + 30-day period) is retired. */
export function legacySubscriptionUpsertRetired(): DomainException {
  return legacyOperationRetired('POST tenant subscription upsert', [
    LEGACY_REPLACEMENTS.subscription,
    LEGACY_REPLACEMENTS.trial,
  ]);
}
