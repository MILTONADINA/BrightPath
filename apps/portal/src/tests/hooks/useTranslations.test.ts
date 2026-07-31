import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as tenantApi from '@/lib/api/tenant';

vi.mock('@/lib/api/tenant', () => ({
  fetchTranslations: vi.fn().mockResolvedValue([
    { id: 't1', key: 'hello', value: 'Hello', language: 'en' },
  ]),
  createTranslation: vi.fn().mockResolvedValue({ id: 't2' }),
  updateTranslation: vi.fn().mockResolvedValue({ id: 't1' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 'ten1' },
    user: { id: 'u1' },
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

import { useTranslations } from '@/hooks/useTranslations';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTranslations', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useTranslations(), { wrapper });
    expect(result.current).toHaveProperty('translations');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('createTranslation');
    expect(result.current).toHaveProperty('updateTranslation');
    expect(result.current).toHaveProperty('isCreating');
    expect(result.current).toHaveProperty('isUpdating');
    expect(result.current).toHaveProperty('t');
  });

  it('translations defaults to empty array', () => {
    const { result } = renderHook(() => useTranslations(), { wrapper });
    expect(Array.isArray(result.current.translations)).toBe(true);
  });

  it('t() returns key as fallback when not found', () => {
    const { result } = renderHook(() => useTranslations(), { wrapper });
    expect(result.current.t('missing_key')).toBe('missing_key');
  });

  it('t() returns provided fallback when not found', () => {
    const { result } = renderHook(() => useTranslations(), { wrapper });
    expect(result.current.t('missing_key', 'Fallback')).toBe('Fallback');
  });

  it('t() resolves the canonical key/value fields', async () => {
    const { result } = renderHook(() => useTranslations(), { wrapper });
    await waitFor(() => expect(result.current.translations).toHaveLength(1));
    expect(result.current.t('hello')).toBe('Hello');
  });

  it('accepts optional localeCode', () => {
    const { result } = renderHook(() => useTranslations('fr'), { wrapper });
    expect(result.current).toHaveProperty('translations');
  });

  // R25-SWEEP regression: fetchTranslations(language?) derives tenant from the JWT.
  // The previous call passed (tenant_id, localeCode), so the tenant UUID became the
  // `language` filter (→ 0 translations) and the real localeCode was dropped.
  it('calls fetchTranslations with localeCode only (never tenant_id leading)', async () => {
    vi.mocked(tenantApi.fetchTranslations).mockClear();
    renderHook(() => useTranslations('fr'), { wrapper });
    await waitFor(() => expect(tenantApi.fetchTranslations).toHaveBeenCalled());
    expect(tenantApi.fetchTranslations).toHaveBeenCalledWith('fr');
    expect(tenantApi.fetchTranslations).not.toHaveBeenCalledWith('ten1', 'fr');
  });

  it('createTranslation is a function', () => {
    const { result } = renderHook(() => useTranslations(), { wrapper });
    expect(typeof result.current.createTranslation).toBe('function');
  });

  it('updateTranslation is a function', () => {
    const { result } = renderHook(() => useTranslations(), { wrapper });
    expect(typeof result.current.updateTranslation).toBe('function');
  });

  // R41-06: TranslationsManager destructures `error` and renders <ErrorState/>
  // on it. The hook must surface the query error so a backend failure shows the
  // error UI instead of silently degrading to an empty translations list.
  it('surfaces the query error when fetchTranslations rejects', async () => {
    vi.mocked(tenantApi.fetchTranslations).mockRejectedValueOnce(
      new Error('boom'),
    );
    const { result } = renderHook(() => useTranslations(), { wrapper });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error).toBeInstanceOf(Error);
  });
});
