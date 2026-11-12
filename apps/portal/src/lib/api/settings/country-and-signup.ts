/**
 * Settings API — Country Presets, Roles, Signup Intents, Onboarding State
 */

import { backendApi } from '../backendApi';

// ============================================================================
// COUNTRY PRESETS
// ============================================================================

export interface CountryCurrency {
  code: string;
  symbol: string;
  name: string;
}

export interface EducationPreset {
  levels: string[];
  grading_system?: string;
  term_system?: string;
}

export interface CountryFormats {
  date: string;
  time: string;
  phone: string;
}

export interface CountryMessaging {
  sms_provider?: string;
  whatsapp_provider?: string;
}

export interface CountryPreset {
  id: string;
  name: string;
  currency: string | CountryCurrency;
  timezone?: string;
  education?: EducationPreset;
  formats?: CountryFormats;
  messaging?: CountryMessaging;
  created_at?: string;
  updated_at?: string;
}

export async function fetchCountries(): Promise<CountryPreset[]> {
  const { data } = await backendApi.get<CountryPreset[]>('/settings/countries');
  return data;
}

/**
 * GET /organization/country-preset returns only the caller tenant's preset id
 * (OrganizationConfigService.getCountryPreset); it carries no gateway list.
 */
export interface TenantCountryPresetRef {
  country_preset_id: string | null;
}

export async function fetchTenantCountryPreset(): Promise<TenantCountryPresetRef | null> {
  try {
    const { data } = await backendApi.get<TenantCountryPresetRef | null>(
      '/organization/country-preset'
    );
    return data;
  } catch {
    return null;
  }
}

export interface CountryPresetDetailed {
  id: string;
  name: string;
  currency: string;
  grading_system?: unknown;
  academic_structure?: unknown;
}

export async function fetchCountryPresetById(id: string): Promise<CountryPresetDetailed | null> {
  try {
    const { data } = await backendApi.get<CountryPresetDetailed>(`/settings/countries/${id}`);
    return data;
  } catch {
    return null;
  }
}

// ============================================================================
// ROLE DESCRIPTIONS
// ============================================================================

export interface RoleDescription {
  role_key: string;
  role_name: string;
  description: string;
  hierarchy_level: number;
  permissions: string[];
}

export async function fetchRoleDescriptions(): Promise<RoleDescription[]> {
  const { data } = await backendApi.get<RoleDescription[]>('/settings/role-descriptions');
  return data;
}

// ============================================================================
// SIGNUP INTENTS
// ============================================================================

export interface SignupIntent {
  id: string;
  email: string;
  full_name: string;
  choice: 'standalone' | 'group';
  token: string;
  status: 'pending' | 'confirmed' | 'expired';
  expires_at: string;
  created_at: string;
}

export async function fetchSignupIntentByToken(token: string): Promise<SignupIntent | null> {
  try {
    const { data } = await backendApi.get<SignupIntent>(`/auth/signup-intents/${token}`);
    return data;
  } catch {
    return null;
  }
}

// fetchSignupIntentByEmail was removed: the backend no longer exposes a
// public lookup-by-email route (it returned the resume token to any caller
// who knew an email — onboarding-hijack vector, PR #161 review P1). To resume
// by email, call sendResumeSignupEmail and let the user follow the link.

export async function sendResumeSignupEmail(email: string): Promise<void> {
  await backendApi.post('/auth/signup-intents/send-resume', { email });
}

// ============================================================================
// ONBOARDING STATE
// ============================================================================

export interface IncompleteOnboardingState {
  current_step: number;
  persona: string;
  completed_at: string | null;
}

export async function fetchIncompleteOnboardingState(): Promise<IncompleteOnboardingState | null> {
  try {
    const { data } = await backendApi.get<IncompleteOnboardingState>('/onboarding/incomplete-state');
    return data;
  } catch {
    return null;
  }
}
