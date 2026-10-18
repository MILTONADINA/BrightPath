/**
 * Tests for useSharedResources hook
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/library', () => ({
  fetchSharedResources: vi.fn().mockResolvedValue([
    { id: 'res1', title: 'Maths Guide', resource_type: 'document', is_published: true },
  ]),
  createSharedResource: vi.fn().mockResolvedValue({ id: 'res2', title: 'New Resource' }),
  publishSharedResource: vi.fn().mockResolvedValue(undefined),
  grantResourcePermission: vi.fn().mockResolvedValue({ id: 'perm1' }),
  logResourceUsage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 'ten1', school_id: 's1' },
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

import { useSharedResources } from '@/hooks/useSharedResources';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSharedResources', () => {
  it('returns all expected properties', () => {
    const { result } = renderHook(() => useSharedResources(), { wrapper });
    expect(result.current).toHaveProperty('resources');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('refetch');
    expect(result.current).toHaveProperty('createResource');
    expect(result.current).toHaveProperty('publishResource');
    expect(result.current).toHaveProperty('grantPermission');
    expect(result.current).toHaveProperty('logUsage');
    expect(result.current).toHaveProperty('isCreating');
    expect(result.current).toHaveProperty('isPublishing');
    expect(result.current).toHaveProperty('isGranting');
  });

  it('fetches shared resources on mount', async () => {
    const { result } = renderHook(() => useSharedResources(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.resources).toEqual([
      { id: 'res1', title: 'Maths Guide', resource_type: 'document', is_published: true },
    ]);
  });

  it('defaults resources to empty array while loading', () => {
    const { result } = renderHook(() => useSharedResources(), { wrapper });
    expect(Array.isArray(result.current.resources)).toBe(true);
  });

  it('accepts optional resourceType filter', async () => {
    const { result } = renderHook(() => useSharedResources('document'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.resources).toBeDefined();
  });

  it('exposes error when the fetch fails so the dashboard can render an ErrorState', async () => {
    const libraryApi = await import('@/lib/api/library');
    vi.mocked(libraryApi.fetchSharedResources).mockRejectedValueOnce(new Error('backend down'));
    const { result } = renderHook(() => useSharedResources(), { wrapper });
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect((result.current.error as Error).message).toBe('backend down');
  });

  it('createResource is callable', () => {
    const { result } = renderHook(() => useSharedResources(), { wrapper });
    expect(typeof result.current.createResource).toBe('function');
  });

  it('publishResource is callable', () => {
    const { result } = renderHook(() => useSharedResources(), { wrapper });
    expect(typeof result.current.publishResource).toBe('function');
  });

  it('grantPermission is callable', () => {
    const { result } = renderHook(() => useSharedResources(), { wrapper });
    expect(typeof result.current.grantPermission).toBe('function');
  });

  it('logUsage is callable', () => {
    const { result } = renderHook(() => useSharedResources(), { wrapper });
    expect(typeof result.current.logUsage).toBe('function');
  });

  it('isPending flags start as false', () => {
    const { result } = renderHook(() => useSharedResources(), { wrapper });
    expect(result.current.isCreating).toBe(false);
    expect(result.current.isPublishing).toBe(false);
    expect(result.current.isGranting).toBe(false);
  });
});
