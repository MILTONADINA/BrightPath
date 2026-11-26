/**
 * Organization Basics API
 *
 * Handles org setup operations for onboarding.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { getUser } from '@/lib/auth/authService';
import { prodConsole } from "@/lib/production-logger";
import type { InstitutionLevel } from '@/lib/constants/institution-levels';

// ============================================================================
// TYPES
// ============================================================================

export interface CountryPreset {
  id: string;
  name: string;
  currency?: string | { code: string; symbol?: string; name?: string };
  timezone?: string;
}

export interface UserProfile {
  tenant_id: string;
  full_name: string;
  email: string;
}

export interface OnboardingState {
  id: string;
  metadata: Record<string, unknown>;
}

// ============================================================================
// USER CONTEXT
// ============================================================================

/**
 * Get current user for org basics.
 */
export async function getCurrentOrgBasicsUser() {
  return getUser();
}

// ============================================================================
// COUNTRY PRESETS
// ============================================================================

/**
 * Load country presets.
 */
export async function loadCountryPresets(): Promise<
  { id: string; name: string }[]
> {
  const response = await backendApi.get<{ success: boolean; data: CountryPreset[] }>(
    '/settings/countries'
  );
  // Backend wraps response in { success, data, meta } - extract the data array
  const countries = response.data?.data || response.data;
  if (!Array.isArray(countries)) {
    prodConsole.warn('[loadCountryPresets] Unexpected response format:', response.data);
    return [];
  }
  return countries.map((p) => ({ id: p.id, name: p.name || 'Unknown Country' }));
}

/**
 * Get country preset details.
 */
export async function getCountryPresetDetails(
  presetId: string
): Promise<{ currency?: string; timezone?: string } | null> {
    const response = await backendApi.get<{ success: boolean; data: CountryPreset[] }>('/settings/countries');
    const countries = response.data?.data || response.data;
    if (!Array.isArray(countries)) return null;
    
    const preset = countries.find(p => p.id === presetId);
    
    // Handle both string and object currency formats
    let currencyCode: string | undefined;
    if (typeof preset?.currency === 'string') {
      currencyCode = preset.currency;
    } else if (typeof preset?.currency === 'object') {
      currencyCode = preset.currency.code;
    }

    return preset ? { currency: currencyCode, timezone: preset.timezone } : null;
}

/**
 * Get country preset with id and currency.
 */
export async function getCountryPresetWithCurrency(
  presetId: string
): Promise<{ id: string; currency?: string } | null> {
    const response = await backendApi.get<{ success: boolean; data: CountryPreset[] }>('/settings/countries');
    const countries = response.data?.data || response.data;
    if (!Array.isArray(countries)) return null;
    
    const preset = countries.find(p => p.id === presetId);
    
    // Handle both string and object currency formats
    let currencyCode: string | undefined;
    if (typeof preset?.currency === 'string') {
      currencyCode = preset.currency;
    } else if (typeof preset?.currency === 'object') {
      currencyCode = preset.currency.code;
    }

    return preset ? { id: preset.id, currency: currencyCode } : null;
}

// ============================================================================
// PROFILE & TENANT
// ============================================================================

/**
 * Get user profile.
 */
export async function getUserProfileForOrg(
  _userId: string
): Promise<UserProfile | null> {
  // Real route: UsersController @Get('me/profile') → GET /users/me/profile.
  // It returns the authenticated caller's profile (tenant derived from JWT);
  // there is no /users/profile route, and onboarding always runs as the caller.
  const { data } = await backendApi.get<UserProfile | null>('/users/me/profile');
  return data;
}

// ============================================================================
// INITIALIZATION
// ============================================================================

/**
 * Initialize Organization (Full Flow)
 */
 export async function initializeOrganization(payload: {
    setupType: 'standalone' | 'group';
    orgName: string;
    slug: string;
    countryPresetId: string;
    currency: string;
    timezone: string;
    locale: string;
    address?: string;
    city?: string;
    postalCode?: string;
    phone?: string;
    email?: string;
    website?: string;
    principalName?: string;
    establishedYear?: number;
    curriculum?: string;
    boardingType?: string;
    gender?: string;
    capacity?: number;
    institutionLevel?: InstitutionLevel;
 }): Promise<{ success: boolean; tenant_id: string }> {
     const { data } = await backendApi.post<{ success: boolean; tenant_id: string }>('/organization/initialize', payload);
     return data;
 }

// ============================================================================
// ONBOARDING STATE
// ============================================================================

/**
 * Get onboarding state for org basics.
 */
export async function getOrgBasicsOnboardingState(
  _userId: string
): Promise<OnboardingState | null> {
  const { data } = await backendApi.get<OnboardingState | null>(
    '/organization/onboarding-state'
  );
  return data;
}

