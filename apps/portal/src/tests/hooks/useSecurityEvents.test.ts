/**
 * Tests for useSecurityEvents hook (src/hooks/useSecurityEvents.ts)
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sessions', () => ({
  fetchAllSecurityAuditEvents: vi.fn().mockResolvedValue([
    { id: 'ev1', event_type: 'login', severity: 'low', resolved: false },
  ]),
  fetchSecurityAuditEvents: vi.fn().mockResolvedValue([
    { id: 'ev1', event_type: 'login', severity: 'low', resolved: false },
  ]),
  createSecurityAuditEvent: vi.fn().mockResolvedValue({ id: 'ev2' }),
  resolveSecurityAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 'ten1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { useSecurityEvents } from '@/hooks/useSecurityEvents';
import { fetchAllSecurityAuditEvents } from '@/lib/api/sessions';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSecurityEvents', () => {
  it('returns events, isLoading, error, createEvent, resolveEvent', () => {
    const { result } = renderHook(() => useSecurityEvents(), { wrapper });
    expect(result.current).toHaveProperty('events');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('createEvent');
    expect(result.current).toHaveProperty('resolveEvent');
  });

  it('fetches security events on mount', async () => {
    const { result } = renderHook(() => useSecurityEvents(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.events).toEqual([
      { id: 'ev1', event_type: 'login', severity: 'low', resolved: false },
    ]);
  });

  it('applies severity on the server before walking the queue', async () => {
    const { result } = renderHook(
      () => useSecurityEvents({ severity: 'critical' }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetchAllSecurityAuditEvents).toHaveBeenCalledWith({
      resolved: undefined,
      severity: 'critical',
    });
    expect(result.current.events).toBeDefined();
  });

  it('accepts resolved filter', async () => {
    const { result } = renderHook(
      () => useSecurityEvents({ resolved: true }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetchAllSecurityAuditEvents).toHaveBeenCalledWith({
      resolved: true,
      severity: undefined,
    });
    expect(result.current.events).toBeDefined();
  });

  it('createEvent is callable as a function', () => {
    const { result } = renderHook(() => useSecurityEvents(), { wrapper });
    expect(typeof result.current.createEvent).toBe('function');
  });

  it('resolveEvent is callable as a function', () => {
    const { result } = renderHook(() => useSecurityEvents(), { wrapper });
    expect(typeof result.current.resolveEvent).toBe('function');
  });

  it('surfaces the query error so consuming pages can render ErrorState', async () => {
    vi.mocked(fetchAllSecurityAuditEvents).mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useSecurityEvents(), { wrapper });
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect((result.current.error as Error).message).toBe('boom');
  });
});
