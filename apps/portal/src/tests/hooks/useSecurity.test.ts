/**
 * Tests for useSecurity hooks
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/security', () => ({
  fetchSecurityStats: vi.fn().mockResolvedValue({ totalVisitors: 10, activeVisitors: 2 }),
  fetchVisitorLogs: vi.fn().mockResolvedValue([{ id: 'vl1', visitor_name: 'John' }]),
  fetchCurrentVisitors: vi.fn().mockResolvedValue([{ id: 'vl2', visitor_name: 'Jane' }]),
  fetchGatePasses: vi.fn().mockResolvedValue([{ id: 'gp1', status: 'pending' }]),
  fetchSecurityIncidents: vi.fn().mockResolvedValue([{ id: 'si1' }]),
  checkInVisitor: vi.fn().mockResolvedValue({ id: 'vl3' }),
  checkOutVisitor: vi.fn().mockResolvedValue({ id: 'vl1', checked_out: true }),
  processGatePass: vi.fn().mockResolvedValue({ id: 'gp1', status: 'approved' }),
  fetchSecurityAuditEvents: vi.fn().mockResolvedValue([{ id: 'ae1' }]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 'ten1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

// Dynamic import inside useRecentSecurityAuditLogs
vi.mock('@/lib/api/sessions', async () => {
  const mod = await vi.importActual<object>('@/lib/api/sessions');
  return {
    ...mod,
    fetchSecurityAuditEvents: vi.fn().mockResolvedValue([{ id: 'ae1' }]),
  };
});

import {
  useSecurityStats,
  useVisitorLogs,
  useCurrentVisitors,
  useCheckInVisitor,
  useCheckOutVisitor,
  useGatePasses,
  useProcessGatePass,
  useSecurityIncidents,
  useRecentSecurityAuditLogs,
} from '@/hooks/useSecurity';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSecurityStats', () => {
  it('fetches security stats', async () => {
    const { result } = renderHook(() => useSecurityStats(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual({ totalVisitors: 10, activeVisitors: 2 });
  });
});

describe('useVisitorLogs', () => {
  it('returns visitor logs', async () => {
    const { result } = renderHook(() => useVisitorLogs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'vl1', visitor_name: 'John' }]);
  });

  it('accepts optional searchTerm and limit', () => {
    const { result } = renderHook(() => useVisitorLogs('John', 10), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useCurrentVisitors', () => {
  it('returns current visitors', async () => {
    const { result } = renderHook(() => useCurrentVisitors(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'vl2', visitor_name: 'Jane' }]);
  });
});

describe('useCheckInVisitor', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useCheckInVisitor(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useCheckOutVisitor', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useCheckOutVisitor(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useGatePasses', () => {
  it('fetches gate passes', async () => {
    const { result } = renderHook(() => useGatePasses(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'gp1', status: 'pending' }]);
  });

  it('accepts optional status filter', () => {
    const { result } = renderHook(() => useGatePasses('pending'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useProcessGatePass', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useProcessGatePass(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useSecurityIncidents', () => {
  it('fetches security incidents', async () => {
    const { result } = renderHook(() => useSecurityIncidents(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'si1' }]);
  });

  it('accepts optional limit', () => {
    const { result } = renderHook(() => useSecurityIncidents(5), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useRecentSecurityAuditLogs', () => {
  it('returns query result with default limit 5', () => {
    const { result } = renderHook(() => useRecentSecurityAuditLogs(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts custom limit', () => {
    const { result } = renderHook(() => useRecentSecurityAuditLogs(10), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});
