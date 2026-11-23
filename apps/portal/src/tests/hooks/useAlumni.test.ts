import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createAlumniMock = vi.fn().mockResolvedValue({ id: 'alum1' });
const fetchAlumniEventsMock = vi.fn().mockResolvedValue([]);

vi.mock('@/lib/api/alumni', () => ({
  getAlumniStatistics: vi.fn().mockResolvedValue({ total: 0 }),
  fetchAlumni: vi.fn().mockResolvedValue([]),
  createAlumni: (...args: unknown[]) => createAlumniMock(...args),
  fetchAlumniEvents: (...args: unknown[]) => fetchAlumniEventsMock(...args),
  createAlumniEvent: vi.fn().mockResolvedValue({ id: 'evt1' }),
  fetchAlumniDonations: vi.fn().mockResolvedValue([]),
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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Feature 46: "upcoming" is the school-local today in the tenant zone. With no
// zone configured the hook sends no date filter rather than guessing one.
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: null, isLoading: false }),
}));

import {
  useAlumniStats,
  useAlumni,
  useCreateAlumni,
  useAlumniEvents,
  useCreateAlumniEvent,
  useAlumniDonations,
} from '@/hooks/useAlumni';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAlumniStats', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAlumniStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useAlumni', () => {
  it('returns query result without filters', () => {
    const { result } = renderHook(() => useAlumni(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('accepts filter options', () => {
    const { result } = renderHook(
      () => useAlumni({ graduationYear: 2020, limit: 10 }),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });
});

describe('useCreateAlumni', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateAlumni(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('posts only the CreateAlumniDto fields with no tenant_id/full_name and a single arg', async () => {
    createAlumniMock.mockClear();
    const { result } = renderHook(() => useCreateAlumni(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        student_id: '11111111-1111-1111-1111-111111111111',
        graduation_year: 2024,
        current_email: 'grad@example.com',
      });
    });

    await waitFor(() => expect(createAlumniMock).toHaveBeenCalledTimes(1));
    // Exactly one argument (no trailing profile.id) and body equals the DTO shape.
    expect(createAlumniMock.mock.calls[0]).toHaveLength(1);
    expect(createAlumniMock).toHaveBeenCalledWith({
      student_id: '11111111-1111-1111-1111-111111111111',
      graduation_year: 2024,
      current_email: 'grad@example.com',
    });
    const body = createAlumniMock.mock.calls[0][0] as Record<string, unknown>;
    expect(body).not.toHaveProperty('tenant_id');
    expect(body).not.toHaveProperty('full_name');
    expect(body).not.toHaveProperty('first_name');
    expect(body).not.toHaveProperty('last_name');
  });
});

// useAlumniDirectory was removed (feature 45 FR-001/FR-002/US-45.1): directory
// search is the grant-bound GET /alumni/directory, not GET /alumni?search=.

describe('useAlumniEvents', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAlumniEvents(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('requests the backend-supported upcoming event filter', async () => {
    fetchAlumniEventsMock.mockClear();
    const { result } = renderHook(() => useAlumniEvents(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchAlumniEventsMock).toHaveBeenCalledTimes(1);
    expect(fetchAlumniEventsMock).toHaveBeenCalledWith({
      upcoming: true,
      fromDate: undefined,
      limit: 10,
    });
  });
});

describe('useCreateAlumniEvent', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateAlumniEvent(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useAlumniDonations', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAlumniDonations(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});
