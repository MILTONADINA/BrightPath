import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({
      data: [
        {
          id: 'dep1',
          version: '2.1.0',
          environment: 'production',
          status: 'deployed',
          deployed_at: '2026-04-01T10:00:00Z',
          waves: [{ name: 'Wave 1', progress: 100, status: 'complete' }],
          release_notes: 'Bug fixes and improvements',
        },
      ],
    }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

import { useDeployments } from '@/hooks/useDeployments';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDeployments', () => {
  it('returns defined result', () => {
    const { result } = renderHook(() => useDeployments(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('has isLoading boolean', () => {
    const { result } = renderHook(() => useDeployments(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('resolves to array of deployments', async () => {
    const { result } = renderHook(() => useDeployments(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('deployment has required fields', async () => {
    const { result } = renderHook(() => useDeployments(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const data = result.current.data;
    if (Array.isArray(data) && data.length > 0) {
      expect(data[0]).toHaveProperty('id');
      expect(data[0]).toHaveProperty('version');
      expect(data[0]).toHaveProperty('status');
      expect(data[0]).toHaveProperty('waves');
    }
  });

  it('has no error on success', async () => {
    const { result } = renderHook(() => useDeployments(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeNull();
  });
});
