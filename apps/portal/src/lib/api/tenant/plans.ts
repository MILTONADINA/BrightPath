/**
 * Tenant API - Plans, Config & Feature Flags
 */

import { backendApi } from '../backendApi';
import {
  subscriptionToTenantPlan,
  planCatalogToDefinition,
  featureFlagRowToFlag,
  featureFlagRowToTenantFlag,
  type SubscriptionResponse,
  type PlanCatalogResponse,
  type BackendFeatureFlagRow,
} from './plan-mappers';

// ============================================
// Types
// ============================================

export interface TenantPlan {
  id: string;
  tenant_id: string;
  plan_tier: string;
  status: string;
  started_at: string;
  expires_at: string | null;
  billing_cycle: string;
}

export interface PlanEntitlement {
  feature_key: string;
  limit_value: number | null;
  is_enabled: boolean;
}

export interface PlanDefinition {
  id: string;
  name: string;
  tier: string;
  monthly_price: number;
  yearly_price: number;
  features: Record<string, unknown>;
  is_active: boolean;
}

// ============================================
// Plan Functions
//
// The canonical contract lives under @Controller('entitlements'); there is no
// `/organization/plan`, `/organization/entitlements`, or `/organization/plans`
// route (all 404). Mapping the backend shapes is delegated to ./plan-mappers.
// ============================================

export async function fetchTenantPlan(_tenantId?: string): Promise<TenantPlan | null> {
  // Tenant resolved from the JWT server-side; no subscription row -> null.
  const { data } = await backendApi.get<SubscriptionResponse | null>(
    '/entitlements/subscription'
  );
  return data ? subscriptionToTenantPlan(data) : null;
}

export async function fetchTenantEntitlements(
  _tenantId?: string
): Promise<PlanEntitlement[]> {
  // JWT-scoped: the backend reads req.user.tenant_id, so no id is sent.
  const { data } = await backendApi.get<PlanEntitlement[]>('/entitlements');
  return data ?? [];
}

export async function fetchPlanDefinitions(): Promise<PlanDefinition[]> {
  const { data } = await backendApi.get<PlanCatalogResponse[]>('/entitlements/plans');
  return (data ?? []).map(planCatalogToDefinition);
}

// ============================================
// Tenant Configuration
// ============================================

export interface TenantConfig {
  id: string;
  tenant_id: string;
  logo_url?: string;
  primary_color?: string;
  secondary_color?: string;
  timezone?: string;
  language?: string;
  date_format?: string;
  currency?: string;
  academic_year_start_month?: number;
}

export async function fetchTenantConfig(_tenantId?: string): Promise<TenantConfig | null> {
  const { data } = await backendApi.get<TenantConfig | null>('/organization/config');
  return data;
}

export async function updateTenantConfig(
  _tenantId: string,
  config: Partial<TenantConfig>
): Promise<TenantConfig> {
  const { data } = await backendApi.patch<TenantConfig>('/organization/config', config);
  return data;
}

// ============================================
// Feature Flags
// ============================================

export interface FeatureFlag {
  id: string;
  tenant_id: string;
  feature_key: string;
  is_enabled: boolean;
  config?: Record<string, unknown>;
}

export async function fetchFeatureFlags(_tenantId?: string): Promise<FeatureFlag[]> {
  const { data } = await backendApi.get<BackendFeatureFlagRow[]>('/feature-flags');
  return (data ?? []).map(featureFlagRowToFlag);
}

export async function updateFeatureFlag(
  _tenantId: string,
  featureKey: string,
  isEnabled: boolean
): Promise<void> {
  await backendApi.patch(`/organization/feature-flags/${featureKey}`, { isEnabled });
}

export interface TenantFeatureFlag {
  id: string;
  tenant_id: string;
  feature_key: string;
  is_enabled: boolean;
  rollout_percentage?: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export async function fetchTenantFeatureFlags(
  _tenantId?: string
): Promise<TenantFeatureFlag[]> {
  const { data } = await backendApi.get<BackendFeatureFlagRow[]>('/feature-flags');
  return (data ?? []).map(featureFlagRowToTenantFlag);
}

// `id` here is the flag KEY (fetchTenantFeatureFlags maps row.key -> id). The
// tenant override is keyed by that key via the JWT-tenant-scoped route
// `PATCH /organization/feature-flags/:key` (the uuid `/:id/toggle` variant has
// no list to source ids from, so we use the key route the read can produce).
export async function toggleFeatureFlag(key: string, isEnabled: boolean): Promise<void> {
  await backendApi.patch(`/organization/feature-flags/${key}`, { isEnabled });
}

export async function createFeatureFlag(
  flag: Omit<TenantFeatureFlag, 'id' | 'created_at' | 'updated_at'>
): Promise<TenantFeatureFlag> {
  const { data } = await backendApi.post<TenantFeatureFlag>(
    '/organization/feature-flags',
    flag
  );
  return data;
}

// ============================================
// Tenant Config (Extended)
// ============================================

export async function getTenantIdFromAuth(): Promise<string | null> {
  // There is no /auth/context route on the backend; the tenant id is carried
  // in the JWT and surfaced via the portal AuthContext profile. Tolerate the
  // missing endpoint (404) so callers fall back to their defaults instead of
  // throwing.
  try {
    const { data } = await backendApi.get<{ tenantId: string | null }>('/auth/context');
    return data?.tenantId ?? null;
  } catch {
    return null;
  }
}

export async function fetchTenantConfigTable(_tenantId?: string) {
  const { data } = await backendApi.get('/organization/config/detailed');
  return data;
}

// ============================================
// Locale Preferences
// ============================================

export interface LocalePreference {
  id: string;
  user_id: string;
  tenant_id: string;
  locale_code: string;
  date_format: string;
  time_format: '12h' | '24h';
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface SupportedLocale {
  id: string;
  tenant_id: string;
  locale_code: string;
  locale_name: string;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

export async function fetchSupportedLocales(_tenantId?: string): Promise<SupportedLocale[]> {
  const { data } = await backendApi.get<SupportedLocale[]>('/organization/locales');
  return data;
}

export async function fetchUserLocalePreference(
  userId: string
): Promise<LocalePreference | null> {
  const { data } = await backendApi.get<LocalePreference | null>(
    `/users/${userId}/locale-preference`
  );
  return data;
}

export async function updateUserLocalePreference(
  userId: string,
  _tenantId: string,
  preferences: Partial<LocalePreference>
): Promise<void> {
  await backendApi.patch(`/users/${userId}/locale-preference`, preferences);
}

// ============================================
// Pricing Tiers
// ============================================

export interface PricingTier {
  id: string;
  name: string;
  display_name: string;
  price_monthly: number;
  price_annual: number | null;
  currency: string;
  max_students: number | null;
  features: string[];
  is_active: boolean;
  display_order: number;
}

interface BackendPlanShape {
  id: string;
  name?: string;
  tier?: string;
  status?: string;
  pricing?: { monthly?: number; annual?: number };
  features?: Record<string, boolean>;
  parameters?: Record<string, number>;
}

export async function fetchPricingTiers(): Promise<PricingTier[]> {
  // Backend exposes plans via `/platform/plans`; there is no dedicated
  // pricing-tiers endpoint. Adapt the plan list into the PricingTier shape.
  const { data } = await backendApi.get('/platform/plans');
  const plans: BackendPlanShape[] = Array.isArray(data)
    ? data
    : ((data as { data?: BackendPlanShape[] })?.data ?? []);
  return plans.map((p, i) => ({
    id: p.id,
    name: p.tier ?? p.name ?? '',
    display_name: p.name ?? p.tier ?? 'Plan',
    price_monthly: Number(p.pricing?.monthly) || 0,
    price_annual: p.pricing?.annual != null ? Number(p.pricing.annual) : null,
    currency: 'USD',
    max_students:
      p.parameters?.max_students != null
        ? Number(p.parameters.max_students)
        : null,
    features: Object.keys(p.features ?? {}).filter((k) => p.features?.[k]),
    is_active: (p.status ?? 'active') === 'active',
    display_order: i,
  }));
}

// ============================================
// Tenant Tier & Feature Flags
// ============================================

export async function fetchTenantTier(_tenantId?: string): Promise<string | null> {
  const { data } = await backendApi.get<{ tier: string | null }>('/organization/tier');
  return data.tier;
}

export async function fetchTenantTierDetails(_tenantId?: string) {
  const { data } = await backendApi.get('/organization/tier/details');
  return data;
}
