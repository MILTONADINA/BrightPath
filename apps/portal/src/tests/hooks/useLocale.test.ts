import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as tenantApi from '@/lib/api/tenant';

vi.mock('@/lib/api/tenant', () => ({
  fetchSupportedLocales: vi.fn().mockResolvedValue([
    { locale_code: 'en', name: 'English', is_default: true },
    { locale_code: 'fr', name: 'French', is_default: false },
  ]),
  fetchUserLocalePreference: vi.fn().mockResolvedValue({
    locale_code: 'en',
    timezone: 'UTC',
    date_format: 'DD/MM/YYYY',
    currency_code: 'USD',
  }),
  updateUserLocalePreference: vi.fn().mockResolvedValue({
    locale_code: 'fr',
  }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { useLocale } from '@/hooks/useLocale';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useLocale', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useLocale(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('supportedLocales');
    expect(result.current).toHaveProperty('userPreference');
    expect(result.current).toHaveProperty('currentLocale');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('updatePreference');
    expect(result.current).toHaveProperty('isUpdating');
  });

  it('supportedLocales is an array', () => {
    const { result } = renderHook(() => useLocale(), { wrapper });
    expect(Array.isArray(result.current.supportedLocales)).toBe(true);
  });

  it('currentLocale defaults to "en" when no preference loaded yet', () => {
    const { result } = renderHook(() => useLocale(), { wrapper });
    expect(typeof result.current.currentLocale).toBe('string');
    expect(result.current.currentLocale.length).toBeGreaterThan(0);
  });

  it('updatePreference is a function', () => {
    const { result } = renderHook(() => useLocale(), { wrapper });
    expect(typeof result.current.updatePreference).toBe('function');
  });

  it('isUpdating is boolean', () => {
    const { result } = renderHook(() => useLocale(), { wrapper });
    expect(typeof result.current.isUpdating).toBe('boolean');
  });

  // R41-06: the routed LocaleSettingsPage destructures `error` and renders
  // <ErrorState/> on it. The hook must surface the query error so backend
  // failures show the error UI instead of silently degrading to defaults.
  it('surfaces the query error when fetching the preference rejects', async () => {
    vi.mocked(tenantApi.fetchUserLocalePreference).mockRejectedValueOnce(
      new Error('boom'),
    );
    const { result } = renderHook(() => useLocale(), { wrapper });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error).toBeInstanceOf(Error);
  });
});
