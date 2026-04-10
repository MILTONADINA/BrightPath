import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/timetable-generator', () => ({
  generateTimetableLegacy: vi.fn().mockResolvedValue([]),
  generateDefaultSlots: vi.fn().mockReturnValue([]),
  validateTimetable: vi.fn().mockReturnValue({ valid: true, conflicts: [] }),
}));

vi.mock('@/lib/api/timetable', () => ({
  fetchTimetableEntries: vi.fn().mockResolvedValue([]),
  bulkCreateTimetableEntries: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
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

import {
  useGenerateTimetable,
  useValidateTimetable,
} from '@/hooks/useTimetableGenerator';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useGenerateTimetable', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useGenerateTimetable(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
    expect(result.current).toHaveProperty('isError');
    expect(result.current).toHaveProperty('isSuccess');
  });

  it('starts in idle state', () => {
    const { result } = renderHook(() => useGenerateTimetable(), { wrapper });
    expect(result.current.isPending).toBe(false);
    expect(result.current.isIdle).toBe(true);
  });
});

describe('useValidateTimetable', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useValidateTimetable(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
    expect(result.current).toHaveProperty('isError');
    expect(result.current).toHaveProperty('isSuccess');
  });

  it('starts in idle state', () => {
    const { result } = renderHook(() => useValidateTimetable(), { wrapper });
    expect(result.current.isPending).toBe(false);
    expect(result.current.isIdle).toBe(true);
  });
});
