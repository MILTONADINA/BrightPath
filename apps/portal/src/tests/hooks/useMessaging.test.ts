import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/messages', () => ({
  fetchMessageChannels: vi.fn().mockResolvedValue([
    { id: 'ch1', name: 'SMS', type: 'sms', tenant_id: 't1' },
  ]),
  fetchMessageOptIns: vi.fn().mockResolvedValue([
    { id: 'oi1', user_id: 'u1', channel_type: 'sms', opted_in: true },
  ]),
  updateMessageOptIn: vi.fn().mockResolvedValue({ id: 'oi1' }),
  fetchMessageDeliveryStatus: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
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

import { useMessaging } from '@/hooks/useMessaging';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useMessaging', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useMessaging(), { wrapper });
    expect(result.current).toHaveProperty('channels');
    expect(result.current).toHaveProperty('optIns');
    expect(result.current).toHaveProperty('updateOptIn');
    expect(result.current).toHaveProperty('getDeliveryStatus');
    expect(result.current).toHaveProperty('isUpdating');
  });

  it('channels defaults to empty array before data loads', () => {
    const { result } = renderHook(() => useMessaging(), { wrapper });
    expect(Array.isArray(result.current.channels)).toBe(true);
  });

  it('optIns defaults to empty array before data loads', () => {
    const { result } = renderHook(() => useMessaging(), { wrapper });
    expect(Array.isArray(result.current.optIns)).toBe(true);
  });

  it('isUpdating is false initially', () => {
    const { result } = renderHook(() => useMessaging(), { wrapper });
    expect(result.current.isUpdating).toBe(false);
  });

  it('updateOptIn is a function', () => {
    const { result } = renderHook(() => useMessaging(), { wrapper });
    expect(typeof result.current.updateOptIn).toBe('function');
  });

  it('getDeliveryStatus is a function', () => {
    const { result } = renderHook(() => useMessaging(), { wrapper });
    expect(typeof result.current.getDeliveryStatus).toBe('function');
  });

  it('getDeliveryStatus calls the api', async () => {
    const { fetchMessageDeliveryStatus } = await import('@/lib/api/messages');
    const { result } = renderHook(() => useMessaging(), { wrapper });
    await result.current.getDeliveryStatus('msg1');
    expect(fetchMessageDeliveryStatus).toHaveBeenCalledWith('msg1');
  });
});
