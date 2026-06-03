/**
 * Tests for useSettings hooks (src/hooks/useSettings.ts)
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/settings', () => ({
  fetchAISettings: vi.fn().mockResolvedValue({ model: 'gpt-4', enabled: true }),
  fetchAdmissionNumberSettings: vi.fn().mockResolvedValue({ prefix: 'ADM', digits: 4 }),
  fetchTenantsForContracts: vi.fn().mockResolvedValue([{ id: 'ten1', name: 'School A' }]),
  fetchContractOverrides: vi.fn().mockResolvedValue([{ id: 'co1' }]),
  fetchSecurityEvents: vi.fn().mockResolvedValue([{ id: 'se1', event_type: 'login' }]),
  fetchAuditLogs: vi.fn().mockResolvedValue([{ id: 'al1', action: 'create' }]),
  fetchUserSessions: vi.fn().mockResolvedValue([{ id: 'us1' }]),
}));

import {
  useAISettings,
  useAdmissionNumberSettings,
  useTenantsForContracts,
  useContractOverrides,
  useSecurityEvents,
  useSecurityAuditLogs,
  useUserSessions,
} from '@/hooks/useSettings';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAISettings', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useAISettings(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches AI settings when tenantId is provided', async () => {
    const { result } = renderHook(() => useAISettings('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual({ model: 'gpt-4', enabled: true });
  });
});

describe('useAdmissionNumberSettings', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useAdmissionNumberSettings(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches admission number settings', async () => {
    const { result } = renderHook(() => useAdmissionNumberSettings('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual({ prefix: 'ADM', digits: 4 });
  });
});

describe('useTenantsForContracts', () => {
  it('fetches all tenants for contracts', async () => {
    const { result } = renderHook(() => useTenantsForContracts(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'ten1', name: 'School A' }]);
  });

  it('has data and isLoading properties', () => {
    const { result } = renderHook(() => useTenantsForContracts(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useContractOverrides', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useContractOverrides(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches contract overrides when tenantId is provided', async () => {
    const { result } = renderHook(() => useContractOverrides('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'co1' }]);
  });
});

describe('useSecurityEvents', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useSecurityEvents(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches security events with default limit', async () => {
    const { result } = renderHook(() => useSecurityEvents('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'se1', event_type: 'login' }]);
  });

  it('accepts custom limit', async () => {
    const { result } = renderHook(() => useSecurityEvents('ten1', 50), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBeDefined();
  });
});

describe('useSecurityAuditLogs', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useSecurityAuditLogs(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches audit logs', async () => {
    const { result } = renderHook(() => useSecurityAuditLogs('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'al1', action: 'create' }]);
  });
});

describe('useUserSessions', () => {
  it('is disabled when userId is undefined', () => {
    const { result } = renderHook(() => useUserSessions(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches user sessions', async () => {
    const { result } = renderHook(() => useUserSessions('u1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'us1' }]);
  });
});
