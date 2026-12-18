import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  deleteParentStudentLink: vi.fn(),
  requirePermission: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  profile: { id: 'parent-1', tenant_id: 'tenant-1' } as { id: string; tenant_id: string } | null,
}));

vi.mock('@/lib/api/guardians', () => ({
  deleteParentStudentLink: (...args: unknown[]) => mocks.deleteParentStudentLink(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: mocks.profile }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: (...args: unknown[]) => mocks.requirePermission(...args),
}));

vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import { useDeleteParentStudentLink } from './useParentStudentLinks';

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useDeleteParentStudentLink(), { wrapper });
  return { result, invalidate };
}

describe('useDeleteParentStudentLink', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.profile = { id: 'parent-1', tenant_id: 'tenant-1' };
    mocks.requirePermission.mockResolvedValue(true);
    mocks.deleteParentStudentLink.mockResolvedValue(undefined);
  });

  it('checks delete permission for that link, deletes it in the caller tenant, and invalidates the parent dashboard children query', async () => {
    const { result, invalidate } = setup();

    await act(async () => {
      await result.current.mutateAsync('link-1');
    });

    expect(mocks.requirePermission).toHaveBeenCalledWith('parent-1', 'delete', 'parent_student_links', 'link-1');
    expect(mocks.deleteParentStudentLink).toHaveBeenCalledTimes(1);
    expect(mocks.deleteParentStudentLink).toHaveBeenCalledWith('link-1', 'tenant-1');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['parent-children'] });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['parent_children'] });
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Relationship removed');
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it('a refused permission check deletes nothing, invalidates nothing and reports the refusal', async () => {
    mocks.requirePermission.mockRejectedValue(new Error('Permission denied'));
    const { result, invalidate } = setup();

    await act(async () => {
      await expect(result.current.mutateAsync('link-1')).rejects.toThrow('Permission denied');
    });

    expect(mocks.deleteParentStudentLink).not.toHaveBeenCalled();
    expect(invalidate).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith('Failed to remove relationship: Permission denied');
  });

  it.each([
    ['no profile', null],
    ['a profile without a tenant', { id: 'parent-1', tenant_id: '' }],
  ])('%s sends no permission check and no delete', async (_case, profile) => {
    mocks.profile = profile;
    const { result, invalidate } = setup();

    await act(async () => {
      await expect(result.current.mutateAsync('link-1')).rejects.toThrow('User profile is not fully loaded');
    });

    expect(mocks.requirePermission).not.toHaveBeenCalled();
    expect(mocks.deleteParentStudentLink).not.toHaveBeenCalled();
    expect(invalidate).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith('Failed to remove relationship: User profile is not fully loaded');
  });

  it('a failed delete is reported and leaves the cache untouched', async () => {
    mocks.deleteParentStudentLink.mockRejectedValue(new Error('Link not found'));
    const { result, invalidate } = setup();

    await act(async () => {
      await expect(result.current.mutateAsync('link-1')).rejects.toThrow('Link not found');
    });

    expect(invalidate).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith('Failed to remove relationship: Link not found');
  });
});
