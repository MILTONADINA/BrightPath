import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/communication', () => ({
  getDeliveryStatus: vi.fn().mockResolvedValue({ message_id: 'msg1', status: 'delivered' }),
  updateDeliveryTracking: vi.fn().mockResolvedValue({ message_id: 'msg1', status: 'read' }),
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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import { useDeliveryTracking } from '@/hooks/useDeliveryTracking';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDeliveryTracking', () => {
  it('returns defined result without messageId', () => {
    const { result } = renderHook(() => useDeliveryTracking(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('has isLoading boolean', () => {
    const { result } = renderHook(() => useDeliveryTracking('msg1'), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('fetches delivery status when messageId provided', async () => {
    const { result } = renderHook(() => useDeliveryTracking('msg1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.deliveryStatus).toBeDefined();
  });

  it('exposes trackDelivery function', () => {
    const { result } = renderHook(() => useDeliveryTracking('msg1'), { wrapper });
    expect(typeof result.current.trackDelivery).toBe('function');
  });

  it('exposes error from the query (null when successful)', async () => {
    const { result } = renderHook(() => useDeliveryTracking('msg1'), { wrapper });
    expect('error' in result.current).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeNull();
  });

  it('does not fetch when messageId is undefined', () => {
    const { result } = renderHook(() => useDeliveryTracking(undefined), { wrapper });
    expect(result.current.deliveryStatus).toBeUndefined();
  });
});
