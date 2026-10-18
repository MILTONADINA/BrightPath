import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/admin', () => ({
  fetchAdminStats: vi.fn().mockResolvedValue({}),
  fetchUsersWithRoles: vi.fn().mockResolvedValue([]),
  fetchTenantUsersWithRoles: vi.fn().mockResolvedValue([]),
  fetchAllRoles: vi.fn().mockResolvedValue([]),
  fetchSchoolSettings: vi.fn().mockResolvedValue({}),
  fetchTerms: vi.fn().mockResolvedValue([]),
  fetchAcademicYears: vi.fn().mockResolvedValue([]),
  fetchPrograms: vi.fn().mockResolvedValue([]),
  fetchResearchProjects: vi.fn().mockResolvedValue([]),
  fetchIntegrations: vi.fn().mockResolvedValue([]),
  fetchSchoolProfile: vi.fn().mockResolvedValue({}),
  updateSchoolProfile: vi.fn().mockResolvedValue({}),
  fetchCommunicationSettings: vi.fn().mockResolvedValue({}),
  saveCommunicationSettings: vi.fn().mockResolvedValue({}),
  fetchTenantConfig: vi.fn().mockResolvedValue({}),
  saveTenantConfig: vi.fn().mockResolvedValue({}),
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

import {
  useSchoolProfile,
  useUpdateSchoolProfile,
  useCommunicationSettings,
  useUpdateCommunicationSettings,
  useTenantConfig,
  useUpdateTenantConfig,
  useAdminStats,
  useUsersWithRoles,
  useTenantUsers,
  useAllRoles,
  useSchoolSettings,
  useTerms,
  useAcademicYears,
  usePrograms,
  useResearchProjects,
  useIntegrations,
} from '@/hooks/useAdmin';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAdminStats', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAdminStats('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useAdminStats(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useSchoolProfile', () => {
  it('returns query result when schoolId provided', () => {
    const { result } = renderHook(() => useSchoolProfile('s1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when schoolId is undefined', () => {
    const { result } = renderHook(() => useSchoolProfile(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useUpdateSchoolProfile', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateSchoolProfile(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useCommunicationSettings', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useCommunicationSettings('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useUpdateCommunicationSettings', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateCommunicationSettings(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useTenantConfig', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useTenantConfig('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useUpdateTenantConfig', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateTenantConfig(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useUsersWithRoles', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useUsersWithRoles('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTenantUsers', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useTenantUsers('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useAllRoles', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAllRoles(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useSchoolSettings', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useSchoolSettings('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTerms', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useTerms('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useAcademicYears', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAcademicYears('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('usePrograms', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => usePrograms('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useResearchProjects', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useResearchProjects('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useIntegrations', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useIntegrations('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});
