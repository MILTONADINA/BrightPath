/**
 * Tenant API - Plans, Config & Feature Flags
 */

import { backendApi } from '../backendApi';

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
// ============================================

export async function fetchTenantPlan(_tenantId?: string): Promise<TenantPlan | null> {
  const { data } = await backendApi.get<TenantPlan | null>('/organization/plan');
  return data;
}

export async function fetchTenantEntitlements(
  _tenantId?: string
): Promise<PlanEntitlement[]> {
  const { data } = await backendApi.get<PlanEntitlement[]>('/organization/entitlements');
  return data;
}

export async function fetchPlanDefinitions(): Promise<PlanDefinition[]> {
  const { data } = await backendApi.get<PlanDefinition[]>('/organization/plans');
  return data;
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
  const { data } = await backendApi.get<FeatureFlag[]>('/organization/feature-flags');
  return data;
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
  const { data } = await backendApi.get<TenantFeatureFlag[]>('/organization/feature-flags');
  return data;
}

export async function toggleFeatureFlag(id: string, isEnabled: boolean): Promise<void> {
  await backendApi.patch(`/organization/feature-flags/${id}/toggle`, { isEnabled });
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
  const { data } = await backendApi.get<{ tenantId: string | null }>('/auth/context');
  return data.tenantId;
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

export async function fetchPricingTiers(): Promise<PricingTier[]> {
  const { data } = await backendApi.get<PricingTier[]>('/organization/pricing-tiers');
  return data;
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
