import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/alumni', () => ({
  createAlumni: vi.fn().mockResolvedValue({}),
  updateAlumni: vi.fn().mockResolvedValue({}),
  fetchAlumni: vi.fn().mockResolvedValue([]),
  fetchAlumniById: vi.fn().mockResolvedValue({}),
  addAlumniEmployment: vi.fn().mockResolvedValue({}),
  updateAlumniEmployment: vi.fn().mockResolvedValue({}),
  recordAlumniDonation: vi.fn().mockResolvedValue({}),
  markThankYouSent: vi.fn().mockResolvedValue(undefined),
  fetchAlumniDonations: vi.fn().mockResolvedValue([]),
  getAlumniDonationStats: vi.fn().mockResolvedValue({}),
  createAlumniEvent: vi.fn().mockResolvedValue({}),
  fetchAlumniEvents: vi.fn().mockResolvedValue([]),
  getAlumniStatistics: vi.fn().mockResolvedValue({}),
  // useAlumni.ts (alumni) also uses these named exports
  fetchAlumniProfiles: vi.fn().mockResolvedValue([]),
  createAlumniProfile: vi.fn().mockResolvedValue({}),
  updateAlumniProfile: vi.fn().mockResolvedValue({}),
  fetchDonations: vi.fn().mockResolvedValue([]),
  getAlumniStats: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  useAlumniProfiles,
  useAlumniProfile,
  useAlumniEvents,
  useAlumniDonations,
  useAlumniStats,
  useCreateAlumniProfile,
  useUpdateAlumniProfile,
  useRecordDonation,
  useCreateAlumniEvent,
} from '@/hooks/queries/useAlumni';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAlumni hooks', () => {
  it('useAlumniProfiles returns result', () => {
    const { result } = renderHook(() => useAlumniProfiles(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAlumniProfile returns result', () => {
    const { result } = renderHook(() => useAlumniProfile('a1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAlumniEvents returns result', () => {
    const { result } = renderHook(() => useAlumniEvents(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAlumniDonations returns result', () => {
    const { result } = renderHook(() => useAlumniDonations(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAlumniStats returns result', () => {
    const { result } = renderHook(() => useAlumniStats(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateAlumniProfile returns mutation', () => {
    const { result } = renderHook(() => useCreateAlumniProfile(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUpdateAlumniProfile returns mutation', () => {
    const { result } = renderHook(() => useUpdateAlumniProfile(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useRecordDonation returns mutation', () => {
    const { result } = renderHook(() => useRecordDonation(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateAlumniEvent returns mutation', () => {
    const { result } = renderHook(() => useCreateAlumniEvent(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
