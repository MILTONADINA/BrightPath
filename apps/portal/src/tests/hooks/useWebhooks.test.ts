import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { fetchWebhookEndpoints } = vi.hoisted(() => ({
  fetchWebhookEndpoints: vi.fn().mockResolvedValue([
    { id: 'wh1', name: 'My Hook', url: 'https://example.com/hook', events: ['payment.success'] },
  ]),
}));

vi.mock('@/lib/api/communication', () => ({
  fetchWebhookEndpoints,
  createWebhookEndpoint: vi.fn().mockResolvedValue({ id: 'wh2' }),
  updateWebhookEndpoint: vi.fn().mockResolvedValue({ id: 'wh1' }),
  deleteWebhookEndpoint: vi.fn().mockResolvedValue(undefined),
  fetchWebhookDeliveries: vi.fn().mockResolvedValue([
    { id: 'wd1', webhook_id: 'wh1', status: 'delivered' },
  ]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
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

import { useWebhooks, useWebhookDeliveries } from '@/hooks/useWebhooks';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useWebhooks', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useWebhooks(), { wrapper });
    expect(result.current).toHaveProperty('webhooks');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('createWebhook');
    expect(result.current).toHaveProperty('updateWebhook');
    expect(result.current).toHaveProperty('deleteWebhook');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useWebhooks(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('createWebhook is a function', () => {
    const { result } = renderHook(() => useWebhooks(), { wrapper });
    expect(typeof result.current.createWebhook).toBe('function');
  });

  it('updateWebhook is a function', () => {
    const { result } = renderHook(() => useWebhooks(), { wrapper });
    expect(typeof result.current.updateWebhook).toBe('function');
  });

  it('deleteWebhook is a function', () => {
    const { result } = renderHook(() => useWebhooks(), { wrapper });
    expect(typeof result.current.deleteWebhook).toBe('function');
  });

  it('webhooks is undefined or array', () => {
    const { result } = renderHook(() => useWebhooks(), { wrapper });
    expect(result.current.webhooks === undefined || Array.isArray(result.current.webhooks)).toBe(true);
  });

  it('exposes error/isError keys so the page can degrade honestly', () => {
    const { result } = renderHook(() => useWebhooks(), { wrapper });
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('isError');
  });

  // Regression for R27-04: when the webhooks read throws (the backend feature
  // is genuinely unbuilt), useWebhooks MUST surface the error so the page's
  // honest "not available yet" branch fires instead of a fake empty manager.
  it('surfaces the query error when fetchWebhookEndpoints rejects', async () => {
    fetchWebhookEndpoints.mockRejectedValueOnce(new Error('This feature is not available yet.'));
    const { result } = renderHook(() => useWebhooks(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBeInstanceOf(Error);
    expect((result.current.error as Error).message).toBe('This feature is not available yet.');
    expect(result.current.webhooks).toBeUndefined();
  });
});

describe('useWebhookDeliveries', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useWebhookDeliveries('wh1'), { wrapper });
    expect(result.current).toHaveProperty('deliveries');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useWebhookDeliveries('wh1'), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('deliveries is undefined or array', () => {
    const { result } = renderHook(() => useWebhookDeliveries('wh1'), { wrapper });
    expect(result.current.deliveries === undefined || Array.isArray(result.current.deliveries)).toBe(true);
  });

  it('exposes error/isError keys', () => {
    const { result } = renderHook(() => useWebhookDeliveries('wh1'), { wrapper });
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('isError');
  });
});
