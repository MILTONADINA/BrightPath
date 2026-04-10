/**
 * Tests for useSchoolSettings hooks
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/admin', () => ({
  fetchSchoolProfile: vi.fn().mockResolvedValue({ id: 's1', name: 'Test School' }),
  updateSchoolProfile: vi.fn().mockResolvedValue({ id: 's1', name: 'Updated School' }),
  fetchAcademicYearsForSettings: vi.fn().mockResolvedValue([{ id: 'ay1', name: '2024' }]),
  fetchTermsForAcademicYear: vi.fn().mockResolvedValue([{ id: 'tm1', name: 'Term 1' }]),
  fetchCommunicationSettings: vi.fn().mockResolvedValue({ email_enabled: true }),
  saveCommunicationSettings: vi.fn().mockResolvedValue({ email_enabled: false }),
  fetchTenantConfig: vi.fn().mockResolvedValue({ theme: 'light' }),
  saveTenantConfig: vi.fn().mockResolvedValue({ theme: 'dark' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 'ten1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

import {
  useSchoolProfile,
  useUpdateSchoolProfile,
  useAcademicYearsForSettings,
  useTermsForAcademicYear,
  useCommunicationSettings,
  useSaveCommunicationSettings,
  useTenantConfig,
  useSaveTenantConfig,
} from '@/hooks/useSchoolSettings';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSchoolProfile', () => {
  it('fetches school profile', async () => {
    const { result } = renderHook(() => useSchoolProfile(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual({ id: 's1', name: 'Test School' });
  });

  it('has data and isLoading properties', () => {
    const { result } = renderHook(() => useSchoolProfile(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useUpdateSchoolProfile', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useUpdateSchoolProfile(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useAcademicYearsForSettings', () => {
  it('fetches academic years', async () => {
    const { result } = renderHook(() => useAcademicYearsForSettings(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'ay1', name: '2024' }]);
  });
});

describe('useTermsForAcademicYear', () => {
  it('is disabled when academicYearId is undefined', () => {
    const { result } = renderHook(() => useTermsForAcademicYear(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches terms when academicYearId is provided', async () => {
    const { result } = renderHook(() => useTermsForAcademicYear('ay1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'tm1', name: 'Term 1' }]);
  });
});

describe('useCommunicationSettings', () => {
  it('fetches communication settings', async () => {
    const { result } = renderHook(() => useCommunicationSettings(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual({ email_enabled: true });
  });
});

describe('useSaveCommunicationSettings', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useSaveCommunicationSettings(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useTenantConfig', () => {
  it('fetches tenant config', async () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual({ theme: 'light' });
  });
});

describe('useSaveTenantConfig', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useSaveTenantConfig(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
