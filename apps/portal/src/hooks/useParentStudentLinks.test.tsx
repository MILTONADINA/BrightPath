import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockDeleteParentStudentLink = vi.fn();

vi.mock('@/lib/api/guardians', () => ({
  deleteParentStudentLink: (...args: unknown[]) =>
    mockDeleteParentStudentLink(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'parent-1', tenant_id: 'tenant-1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { useDeleteParentStudentLink } from './useParentStudentLinks';

describe('useDeleteParentStudentLink', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDeleteParentStudentLink.mockResolvedValue(undefined);
  });

  it('invalidates the parent dashboard children query after deletion', async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useDeleteParentStudentLink(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync('link-1');
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['parent-children'] });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['parent_children'] });
  });
});
