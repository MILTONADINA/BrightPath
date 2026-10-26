/**
 * Tenant API - Locale & Format Preferences
 *
 * The backend speaks `locale`; the portal type uses `locale_code`. Translate at
 * this API boundary so every caller (LocaleSettingsPage, LanguageSelector)
 * stays on the portal's `locale_code` convention. The backend's
 * UpdateLocalePreferenceDto runs under a whitelist + forbidNonWhitelisted
 * ValidationPipe, so sending the unknown `locale_code` key is rejected with 400.
 */

import { backendApi } from '../backendApi';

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
  tenant_id: string | null;
  locale_code: string;
  locale_name: string;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

// Backend wire shape: uses `locale`, not `locale_code`.
interface BackendLocalePreference {
  locale?: string;
  date_format?: string;
  time_format?: '12h' | '24h';
  timezone?: string;
}

export async function fetchSupportedLocales(_tenantId?: string): Promise<SupportedLocale[]> {
  const { data } = await backendApi.get<SupportedLocale[]>('/organization/locales');
  return data;
}

export async function fetchUserLocalePreference(
  userId: string
): Promise<LocalePreference | null> {
  const { data } = await backendApi.get<BackendLocalePreference | null>(
    `/users/${userId}/locale-preference`
  );
  if (!data) return null;
  const { locale, ...rest } = data;
  return { ...rest, locale_code: locale } as LocalePreference;
}

export async function updateUserLocalePreference(
  userId: string,
  _tenantId: string,
  preferences: Partial<LocalePreference>
): Promise<void> {
  const { locale_code, ...rest } = preferences;
  const body =
    locale_code !== undefined ? { ...rest, locale: locale_code } : rest;
  await backendApi.patch(`/users/${userId}/locale-preference`, body);
}
