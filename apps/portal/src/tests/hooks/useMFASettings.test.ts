import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sessions', () => ({
  fetchMFASettings: vi.fn().mockResolvedValue({ enabled: false, method: null }),
  setupMFASettings: vi.fn().mockResolvedValue({ id: 'mfas1', method: 'totp' }),
  enableMFASettings: vi.fn().mockResolvedValue({ id: 'mfas1', enabled: true }),
  disableMFASettings: vi.fn().mockResolvedValue({ id: 'mfas1', enabled: false }),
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
});
