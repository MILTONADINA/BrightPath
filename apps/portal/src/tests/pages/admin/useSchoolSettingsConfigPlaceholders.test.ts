/**
 * INV-TRUTH-005 — a placeholder MUST NOT become persisted state.
 *
 * The localization editor used to seed `currency: "KES"` /
 * `timezone: "Africa/Nairobi"` and hydrate with `|| "KES"` / `||
 * "Africa/Nairobi"` fallbacks, then PATCH unconditionally. A Nigerian tenant
 * whose columns were unset — or whose tenant-config GET failed — had Kenyan
 * currency and an East African timezone written as its configuration because an
 * admin opened the tab and pressed Save. Currency drives invoicing and money
 * formatting; timezone drives attendance day boundaries.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const updateTenantConfig = vi.fn().mockResolvedValue(undefined);
const patch = vi.fn().mockResolvedValue({ data: {} });
const toastError = vi.fn();
const tenantConfigData: { current: unknown } = { current: undefined };

vi.mock('@/hooks/useAdmin', () => ({
  useCommunicationSettings: () => ({ data: undefined }),
  useUpdateCommunicationSettings: () => ({ mutateAsync: vi.fn() }),
  useTenantConfig: () => ({ data: tenantConfigData.current }),
  useUpdateTenantConfig: () => ({ mutateAsync: updateTenantConfig }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 'ten1' } }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: (...a: unknown[]) => toastError(...a) },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { patch: (...a: unknown[]) => patch(...a) },
}));

import { useSchoolSettingsConfig } from '@/pages/admin/hooks/useSchoolSettingsConfig';

describe('useSchoolSettingsConfig — placeholders never become state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tenantConfigData.current = undefined;
  });

  it('shows no currency or timezone at all until the tenant config is read', () => {
    const { result } = renderHook(() => useSchoolSettingsConfig());

    expect(result.current.localizationSettings.currency).toBe('');
    expect(result.current.localizationSettings.timezone).toBe('');
    expect(result.current.tenantConfigLoaded).toBe(false);
  });

  it('refuses to PATCH localization when the tenant config never loaded', async () => {
    const { result } = renderHook(() => useSchoolSettingsConfig());

    await act(async () => {
      await result.current.handleSaveLocalization();
    });

    expect(patch).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });

  it('leaves an unset currency/timezone unset instead of substituting KES / Africa/Nairobi', async () => {
    // A tenant row whose currency and timezone columns have never been set.
    tenantConfigData.current = { config: { settings: { language: 'fr' } } };

    const { result } = renderHook(() => useSchoolSettingsConfig());

    expect(result.current.localizationSettings.currency).toBe('');
    expect(result.current.localizationSettings.timezone).toBe('');

    await act(async () => {
      await result.current.handleSaveLocalization();
    });

    // Nothing is written: BrightPath does not pick a country's money or clock.
    expect(patch).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });

  it('PATCHes exactly what the operator chose once currency and timezone are set', async () => {
    tenantConfigData.current = {
      config: {
        currency: 'NGN',
        timezone: 'Africa/Lagos',
        settings: { language: 'fr', date_format: 'YYYY-MM-DD', other: 'keep-me' },
      },
    };

    const { result } = renderHook(() => useSchoolSettingsConfig());
    await act(async () => {
      await result.current.handleSaveLocalization();
    });

    expect(patch).toHaveBeenCalledTimes(1);
    const [path, body] = patch.mock.calls[0] as [string, Record<string, unknown>];
    expect(path).toBe('/settings/tenants');
    expect(body.currency).toBe('NGN');
    expect(body.timezone).toBe('Africa/Lagos');
    expect(body.settings).toMatchObject({ language: 'fr', date_format: 'YYYY-MM-DD', other: 'keep-me' });
  });

  it('refuses to save privacy settings over an unloaded config envelope', async () => {
    const { result } = renderHook(() => useSchoolSettingsConfig());

    await act(async () => {
      await result.current.handleUpdatePrivacy();
    });

    // Saving here would have spread `{}` over every other stored tenant setting
    // while inventing three privacy flags nobody chose.
    expect(updateTenantConfig).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });
});
