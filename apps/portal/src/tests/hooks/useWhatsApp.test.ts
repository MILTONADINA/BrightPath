import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/communication', () => ({
  sendWhatsAppMessage: vi.fn().mockResolvedValue({ messageId: 'msg123', status: 'sent' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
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

import { useWhatsApp } from '@/hooks/useWhatsApp';
import * as communicationApi from '@/lib/api/communication';
import { requirePermission } from '@/lib/authorization/checkPermissions';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useWhatsApp', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useWhatsApp(), { wrapper });
    expect(result.current).toHaveProperty('sendWhatsApp');
    expect(result.current).toHaveProperty('sendWhatsAppAsync');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('isError');
    expect(result.current).toHaveProperty('error');
  });

  it('sendWhatsApp is a function', () => {
    const { result } = renderHook(() => useWhatsApp(), { wrapper });
    expect(typeof result.current.sendWhatsApp).toBe('function');
  });

  it('sendWhatsAppAsync is a function', () => {
    const { result } = renderHook(() => useWhatsApp(), { wrapper });
    expect(typeof result.current.sendWhatsAppAsync).toBe('function');
  });

  it('isLoading starts false', () => {
    const { result } = renderHook(() => useWhatsApp(), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });

  it('isError starts false', () => {
    const { result } = renderHook(() => useWhatsApp(), { wrapper });
    expect(result.current.isError).toBe(false);
  });

  it('error starts null', () => {
    const { result } = renderHook(() => useWhatsApp(), { wrapper });
    expect(result.current.error).toBeNull();
  });

  it('rejects unavailable delivery before permission checks or provider calls', async () => {
    vi.clearAllMocks();
    const { result } = renderHook(() => useWhatsApp(), { wrapper });

    await act(async () => {
      await expect(result.current.sendWhatsAppAsync({
        tenant_id: 't1',
        to: '+254700000000',
        message: 'Hello',
      })).rejects.toThrow(/unavailable/i);
    });

    expect(requirePermission).not.toHaveBeenCalled();
    expect(communicationApi.sendWhatsAppMessage).not.toHaveBeenCalled();
  });
});
