import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/communication', () => ({
  fetchCommunicationSettings: vi.fn().mockResolvedValue(null),
  updateCommunicationSettings: vi.fn().mockResolvedValue({}),
  fetchCommunicationPermissions: vi.fn().mockResolvedValue([]),
  updateCommunicationPermission: vi.fn().mockResolvedValue({}),
  fetchAllowedRecipients: vi.fn().mockResolvedValue([]),
  fetchMessageApprovals: vi.fn().mockResolvedValue([]),
  approveOrRejectMessage: vi.fn().mockResolvedValue({}),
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

import {
  useCommunicationSettings,
  useUpdateCommunicationSettings,
  useCommunicationPermissions,
  useUpdateCommunicationPermission,
  useAllowedRecipients,
  useMessageApprovals,
  useApproveMessage,
} from '@/hooks/useCommunicationPermissions';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCommunicationSettings', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useCommunicationSettings(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useUpdateCommunicationSettings', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useUpdateCommunicationSettings(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useUpdateCommunicationSettings(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useCommunicationPermissions', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useCommunicationPermissions(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useUpdateCommunicationPermission', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useUpdateCommunicationPermission(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});

describe('useAllowedRecipients', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useAllowedRecipients(), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useMessageApprovals', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useMessageApprovals(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useApproveMessage', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useApproveMessage(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useApproveMessage(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});
