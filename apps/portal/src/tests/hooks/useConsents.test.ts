import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/consents/consentService', () => ({
  consentService: {
    hasConsent: vi.fn().mockResolvedValue(true),
    grantConsent: vi.fn().mockResolvedValue(undefined),
    revokeConsent: vi.fn().mockResolvedValue(undefined),
  },
  MessageChannel: {},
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

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useConsents } from '@/hooks/useConsents';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useConsents', () => {
  it('returns expected properties', () => {
    const { result } = renderHook(() => useConsents(), { wrapper });
    expect(result.current).toHaveProperty('consents');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('toggleConsent');
    expect(result.current).toHaveProperty('isToggling');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useConsents(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('toggleConsent is a function', () => {
    const { result } = renderHook(() => useConsents(), { wrapper });
    expect(typeof result.current.toggleConsent).toBe('function');
  });

  it('isToggling starts as false', () => {
    const { result } = renderHook(() => useConsents(), { wrapper });
    expect(result.current.isToggling).toBe(false);
  });

  it('error starts as null', () => {
    const { result } = renderHook(() => useConsents(), { wrapper });
    expect(result.current.error).toBeNull();
  });
});
