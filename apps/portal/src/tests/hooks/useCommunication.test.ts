import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/communication', () => ({
  fetchTenantCommunications: vi.fn().mockResolvedValue([]),
  createCommunicationDraft: vi.fn().mockResolvedValue({ id: 'comm-1' }),
  sendCommunicationById: vi.fn().mockResolvedValue({ id: 'comm-1', status: 'sent' }),
  addCommunicationRecipients: vi.fn().mockResolvedValue([]),
  fetchCommunicationRecipients: vi.fn().mockResolvedValue([]),
  fetchUnreadParentMessages: vi.fn().mockResolvedValue([]),
  fetchStudentAnnouncements: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/hooks/useToast', () => ({
  toast: vi.fn(),
  useToast: () => ({ toast: vi.fn() }),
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useCommunications,
  useCreateCommunication,
  useSendCommunication,
  useAddCommunicationRecipients,
  useStudentsForCommunication,
  useParentsForCommunication,
  useStaffForCommunication,
  useUnreadMessages,
  useStudentAnnouncements,
} from '@/hooks/useCommunication';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCommunications', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useCommunications(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts a limit parameter', () => {
    const { result } = renderHook(() => useCommunications(50), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useCreateCommunication', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useCreateCommunication(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useCreateCommunication(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useSendCommunication', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useSendCommunication(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});

describe('useAddCommunicationRecipients', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useAddCommunicationRecipients(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});

describe('useStudentsForCommunication', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useStudentsForCommunication(), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useParentsForCommunication', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useParentsForCommunication(), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useStaffForCommunication', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useStaffForCommunication(), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useUnreadMessages', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useUnreadMessages('parent-1'), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is idle when parentProfileId is empty', () => {
    const { result } = renderHook(() => useUnreadMessages(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useStudentAnnouncements', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useStudentAnnouncements('student-1'), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
  });
});
