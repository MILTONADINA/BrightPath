import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/integrations', () => ({
  fetchMpesaSettings: vi.fn().mockResolvedValue({ shortcode: '123456', is_sandbox: true }),
  saveMpesaSettings: vi.fn().mockResolvedValue(undefined),
  testMpesaConnection: vi.fn().mockResolvedValue({ success: true }),
  fetchBankAccountSettings: vi.fn().mockResolvedValue({ bank_name: 'Equity Bank' }),
  saveBankAccountSettings: vi.fn().mockResolvedValue(undefined),
  fetchGoogleClassroomIntegration: vi.fn().mockResolvedValue({ connected: false }),
  requestClassroomSync: vi.fn().mockResolvedValue(undefined),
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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useMpesaSettings,
  useSaveMpesaSettings,
  useTestMpesaConnection,
  useBankAccountSettings,
  useSaveBankAccountSettings,
  useGoogleClassroomIntegration,
  useSyncClassroomCourses,
} from '@/hooks/useIntegrations';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useIntegrations', () => {
  it('useMpesaSettings returns a query', () => {
    const { result } = renderHook(() => useMpesaSettings(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('useSaveMpesaSettings returns a mutation', () => {
    const { result } = renderHook(() => useSaveMpesaSettings(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useTestMpesaConnection returns a mutation', () => {
    const { result } = renderHook(() => useTestMpesaConnection(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useBankAccountSettings returns a query', () => {
    const { result } = renderHook(() => useBankAccountSettings(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useSaveBankAccountSettings returns a mutation', () => {
    const { result } = renderHook(() => useSaveBankAccountSettings(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useGoogleClassroomIntegration returns a query', () => {
    const { result } = renderHook(() => useGoogleClassroomIntegration(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useSyncClassroomCourses returns a mutation', () => {
    const { result } = renderHook(() => useSyncClassroomCourses(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });
});
