import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sessions', () => ({
  fetchMFASettings: vi.fn().mockResolvedValue({ enabled: false, method: undefined, verified: false }),
  setupMFASettings: vi.fn().mockResolvedValue({ secret: 'S', qrCode: 'Q', backupCodes: [] }),
  enableMFASettings: vi.fn().mockResolvedValue(undefined),
  disableMFASettings: vi.fn().mockResolvedValue(undefined),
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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { useMFASettings } from '@/hooks/useMFASettings';
import { requirePermission } from '@/lib/authorization/checkPermissions';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useMFASettings', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useMFASettings(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('settings');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('setupMFA');
    expect(result.current).toHaveProperty('enableMFA');
    expect(result.current).toHaveProperty('disableMFA');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useMFASettings(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('setupMFA is a function', () => {
    const { result } = renderHook(() => useMFASettings(), { wrapper });
    expect(typeof result.current.setupMFA).toBe('function');
  });

  it('enableMFA is a function', () => {
    const { result } = renderHook(() => useMFASettings(), { wrapper });
    expect(typeof result.current.enableMFA).toBe('function');
  });

  it('disableMFA is a function', () => {
    const { result } = renderHook(() => useMFASettings(), { wrapper });
    expect(typeof result.current.disableMFA).toBe('function');
  });

  it('reads status with the authenticated profile id (a real UUID path segment)', async () => {
    const api = await import('@/lib/api/sessions');
    renderHook(() => useMFASettings(), { wrapper });
    await waitFor(() => expect(api.fetchMFASettings).toHaveBeenCalledWith('u1'));
  });

  it('setupMFA passes profile.id + method (not an options object) to the API', async () => {
    const api = await import('@/lib/api/sessions');
    const { result } = renderHook(() => useMFASettings(), { wrapper });
    await act(async () => { result.current.setupMFA({ method: 'totp' }); });
    await waitFor(() => expect(api.setupMFASettings).toHaveBeenCalledWith('u1', 'totp'));
  });

  it('enableMFA verifies with profile.id + the user-entered code', async () => {
    const api = await import('@/lib/api/sessions');
    const { result } = renderHook(() => useMFASettings(), { wrapper });
    await act(async () => { result.current.enableMFA('123456'); });
    await waitFor(() => expect(api.enableMFASettings).toHaveBeenCalledWith('u1', '123456'));
  });

  it('disableMFA targets profile.id', async () => {
    const api = await import('@/lib/api/sessions');
    const { result } = renderHook(() => useMFASettings(), { wrapper });
    await act(async () => { result.current.disableMFA(); });
    await waitFor(() => expect(api.disableMFASettings).toHaveBeenCalledWith('u1'));
  });

  it('lets the self-service MFA endpoint make the authorization decision', async () => {
    const api = await import('@/lib/api/sessions');
    vi.mocked(api.setupMFASettings).mockClear();
    vi.mocked(requirePermission).mockRejectedValueOnce(
      new Error('generic oracle denied'),
    );
    const { result } = renderHook(() => useMFASettings(), { wrapper });

    act(() => result.current.setupMFA({ method: 'totp' }));

    await waitFor(() => {
      expect(api.setupMFASettings).toHaveBeenCalledWith('u1', 'totp');
    });
  });
});
