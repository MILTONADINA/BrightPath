import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as analyticsApi from '@/lib/api/analytics';

vi.mock('@/lib/api/analytics', () => ({
  fetchAccessibilityPreferences: vi.fn().mockResolvedValue(null),
  upsertAccessibilityPreferences: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import { useAccessibility } from '@/hooks/useAccessibility';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAccessibility', () => {
  it('returns result', () => {
    const { result } = renderHook(() => useAccessibility(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('exposes preferences, isLoading, updatePreference, isUpdating', () => {
    const { result } = renderHook(() => useAccessibility(), { wrapper });
    expect(result.current).toHaveProperty('preferences');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('updatePreference');
    expect(result.current).toHaveProperty('isUpdating');
  });

  it('preferences has expected accessibility fields', () => {
    const { result } = renderHook(() => useAccessibility(), { wrapper });
    const prefs = result.current.preferences;
    expect(prefs).toHaveProperty('large_text');
    expect(prefs).toHaveProperty('high_contrast');
    expect(prefs).toHaveProperty('reduce_motion');
  });

  it('updatePreference is a function', () => {
    const { result } = renderHook(() => useAccessibility(), { wrapper });
    expect(typeof result.current.updatePreference).toBe('function');
  });

  // R41-06: AccessibilitySettings(+Page) destructures `error` and renders
  // <ErrorState/> on it. The hook must surface the query error so a backend
  // failure shows the error UI instead of silently degrading to defaults.
  it('surfaces the query error when fetching preferences rejects', async () => {
    vi.mocked(analyticsApi.fetchAccessibilityPreferences).mockRejectedValueOnce(
      new Error('boom'),
    );
    const { result } = renderHook(() => useAccessibility(), { wrapper });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error).toBeInstanceOf(Error);
  });
});
