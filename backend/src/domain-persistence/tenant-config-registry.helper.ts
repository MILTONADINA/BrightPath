import { reviewJsonExtension } from '../common/graph-domain-persistence-policy-helper';

/**
 * Tenant configuration key registry (BP-TENANT-CONFIG-VERSION-001, FR-008).
 *
 * A tenant override is a versioned JSON extension, admitted only with a
 * validator, an index/query plan (idx_tenant_config_versions_lookup) and
 * migration cases. Which keys exist, and the platform catalogue row each one
 * overrides, are not specified by feature 14 (open question), so the registry
 * is EMPTY: every write is refused with TENANT.CONFIG.KEY_UNKNOWN until a key
 * is registered here with its own validator.
 */
export interface TenantConfigKeyDefinition {
  schemaVersion: number;
  /** Top-level keys the value may carry (checked against the JSON boundary). */
  keys: readonly string[];
  validate(value: unknown): boolean;
}

export const TENANT_CONFIG_KEY_REGISTRY: Readonly<
  Record<string, TenantConfigKeyDefinition>
> = {};

export function tenantConfigDefinition(
  key: string,
): TenantConfigKeyDefinition | null {
  const definition = Object.prototype.hasOwnProperty.call(
    TENANT_CONFIG_KEY_REGISTRY,
    key,
  )
    ? TENANT_CONFIG_KEY_REGISTRY[key]
    : null;
  if (!definition) return null;
  // A registered key must itself respect the JSON extension boundary.
  const review = reviewJsonExtension({
    column: 'tenant_config_versions.value',
    keys: definition.keys,
    schemaVersion: definition.schemaVersion,
    hasValidator: true,
    hasIndexOrQueryPlan: true,
    hasMigrationCases: true,
  });
  return review.ok ? definition : null;
}

/** The value's own top-level keys must be the definition's and validate. */
export function tenantConfigValueValid(
  definition: TenantConfigKeyDefinition,
  value: unknown,
): boolean {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const extra = Object.keys(value).filter(
      (k) => !definition.keys.includes(k),
    );
    if (extra.length > 0) return false;
  }
  return definition.validate(value);
}
