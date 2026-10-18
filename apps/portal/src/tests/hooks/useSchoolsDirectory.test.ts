/**
 * Tests for useSchoolsDirectory hook
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockSetSearchParams = vi.fn();
const ownerApi = vi.hoisted(() => ({ context: vi.fn(), schools: vi.fn() }));

vi.mock('react-router-dom', () => ({
  useSearchParams: () => [new URLSearchParams(), mockSetSearchParams],
}));

vi.mock('@/lib/api/owner', () => ({
  fetchOwnerContext: ownerApi.context,
  fetchSchoolsDirectoryList: ownerApi.schools,
  createSchool: vi.fn().mockResolvedValue({ id: 'sc2' }),
  updateSchool: vi.fn().mockResolvedValue({ id: 'sc1' }),
  suspendSchool: vi.fn().mockResolvedValue({ id: 'sc1', status: 'suspended' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 'ten1' },
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useSchoolsDirectory } from '@/hooks/useSchoolsDirectory';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSchoolsDirectory', () => {
  beforeEach(() => {
    ownerApi.context.mockReset().mockResolvedValue({ organization_id: 'org1' });
    ownerApi.schools.mockReset().mockResolvedValue([
      { id: 'sc1', name: 'School A', status: 'active', school_type: 'secondary' },
    ]);
  });

  it('returns all expected properties', () => {
    const { result } = renderHook(() => useSchoolsDirectory(), { wrapper });
    expect(result.current).toHaveProperty('schoolsList');
    expect(result.current).toHaveProperty('schoolsLoading');
    expect(result.current).toHaveProperty('searchQuery');
    expect(result.current).toHaveProperty('setSearchQuery');
    expect(result.current).toHaveProperty('isAddDialogOpen');
    expect(result.current).toHaveProperty('isEditDialogOpen');
    expect(result.current).toHaveProperty('isSuspendDialogOpen');
    expect(result.current).toHaveProperty('formData');
    expect(result.current).toHaveProperty('handleAddSchool');
    expect(result.current).toHaveProperty('handleEditSchool');
    expect(result.current).toHaveProperty('handleSuspendSchool');
    expect(result.current).toHaveProperty('openEditDialog');
    expect(result.current).toHaveProperty('openSuspendDialog');
    expect(result.current).toHaveProperty('createSchoolMutation');
    expect(result.current).toHaveProperty('updateSchoolMutation');
    expect(result.current).toHaveProperty('suspendSchoolMutation');
  });

  it('initializes with empty search query', () => {
    const { result } = renderHook(() => useSchoolsDirectory(), { wrapper });
    expect(result.current.searchQuery).toBe('');
  });

  it('initializes with closed dialogs', () => {
    const { result } = renderHook(() => useSchoolsDirectory(), { wrapper });
    expect(result.current.isAddDialogOpen).toBe(false);
    expect(result.current.isEditDialogOpen).toBe(false);
    expect(result.current.isSuspendDialogOpen).toBe(false);
  });

  it('updates searchQuery via setSearchQuery', () => {
    const { result } = renderHook(() => useSchoolsDirectory(), { wrapper });
    act(() => {
      result.current.setSearchQuery('Academy');
    });
    expect(result.current.searchQuery).toBe('Academy');
  });

  it('opens add dialog via setIsAddDialogOpen', () => {
    const { result } = renderHook(() => useSchoolsDirectory(), { wrapper });
    act(() => {
      result.current.setIsAddDialogOpen(true);
    });
    expect(result.current.isAddDialogOpen).toBe(true);
  });

  it('openEditDialog sets selectedSchool and opens edit dialog', () => {
    const { result } = renderHook(() => useSchoolsDirectory(), { wrapper });
    const school = { id: 'sc1', name: 'School A', status: 'active', school_type: 'secondary', address: '123 St', phone: '0700', email: 'a@b.com' } as any;
    act(() => {
      result.current.openEditDialog(school);
    });
    expect(result.current.isEditDialogOpen).toBe(true);
    expect(result.current.selectedSchool).toEqual(school);
    expect(result.current.formData.name).toBe('School A');
  });

  it('does not fabricate secondary when an existing school has no type', () => {
    const { result } = renderHook(() => useSchoolsDirectory(), { wrapper });
    const school = {
      id: 'sc-missing-type',
      name: 'School Without Type',
      status: 'active',
    } as any;

    act(() => result.current.openEditDialog(school));

    expect(result.current.formData.school_type).toBe('');
  });

  it('openSuspendDialog sets selectedSchool and opens suspend dialog', () => {
    const { result } = renderHook(() => useSchoolsDirectory(), { wrapper });
    const school = { id: 'sc1', name: 'School A', status: 'active' } as any;
    act(() => {
      result.current.openSuspendDialog(school);
    });
    expect(result.current.isSuspendDialogOpen).toBe(true);
    expect(result.current.selectedSchool).toEqual(school);
  });

  it('loads schools list after owner context resolves', async () => {
    const { result } = renderHook(() => useSchoolsDirectory(), { wrapper });
    // Wait for ownerContext then schoolsList to both resolve
    await waitFor(() => expect(result.current.schoolsList).toBeDefined(), { timeout: 3000 });
    expect(result.current.schoolsList).toEqual([
      { id: 'sc1', name: 'School A', status: 'active', school_type: 'secondary' },
    ]);
  });

  it('exposes a failed directory read instead of an empty list (INV-TRUTH-001)', async () => {
    const failure = new Error('directory unavailable');
    ownerApi.schools.mockRejectedValueOnce(failure);
    const { result } = renderHook(() => useSchoolsDirectory(), { wrapper });
    await waitFor(() => expect(result.current.schoolsError).toBe(failure));
    expect(result.current.schoolsList).toBeUndefined();
    act(() => result.current.refetchSchools());
    await waitFor(() => expect(ownerApi.schools).toHaveBeenCalledTimes(2));
  });
});
