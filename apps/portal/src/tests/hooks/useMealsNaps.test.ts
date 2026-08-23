import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { tenantTodayMock, tenantWallClockTimeMock } = vi.hoisted(() => ({
  tenantTodayMock: vi.fn(() => '2026-08-21'),
  tenantWallClockTimeMock: vi.fn(() => '08:30:45'),
}));

vi.mock('@/lib/api/preprimary', () => ({
  fetchEcdChildren: vi.fn().mockResolvedValue([]),
  fetchFeedingLogs: vi.fn().mockResolvedValue([]),
  fetchNapLogs: vi.fn().mockResolvedValue([]),
  logMeal: vi.fn().mockResolvedValue({ id: 'feed1' }),
  logNap: vi.fn().mockResolvedValue({ id: 'nap1' }),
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

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/lib/date/tenant-day', () => ({
  tenantToday: tenantTodayMock,
  tenantWallClockTime: tenantWallClockTimeMock,
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import {
  useEcdChildren,
  useFeedingLogs,
  useNapLogs,
  useLogMeal,
  useLogNap,
  napDurationMinutes,
} from '@/hooks/useMealsNaps';
import { logMeal, logNap } from '@/lib/api/preprimary';
import { logAuditEvent } from '@/lib/audit/auditLogger';

const mockLogAuditEvent = vi.mocked(logAuditEvent);

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useEcdChildren', () => {
  it('returns query object with isLoading and data', () => {
    const { result } = renderHook(() => useEcdChildren(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('data');
  });
});

describe('useFeedingLogs', () => {
  it('is disabled without studentId and date', () => {
    const { result } = renderHook(() => useFeedingLogs(), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is enabled when both studentId and date are provided', () => {
    const { result } = renderHook(
      () => useFeedingLogs('stu1', '2026-04-09'),
      { wrapper }
    );
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useNapLogs', () => {
  it('is disabled without studentId and date', () => {
    const { result } = renderHook(() => useNapLogs(), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is enabled when both params are provided', () => {
    const { result } = renderHook(
      () => useNapLogs('stu1', '2026-04-09'),
      { wrapper }
    );
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('napDurationMinutes', () => {
  it('computes minutes between two HH:mm strings', () => {
    expect(napDurationMinutes('13:00', '14:30')).toBe(90);
  });

  it('handles HH:mm:ss and crossing midnight', () => {
    expect(napDurationMinutes('23:30:00', '00:15:00')).toBe(45);
  });

  it('returns undefined when a bound is missing or unparseable', () => {
    expect(napDurationMinutes('13:00', '')).toBeUndefined();
    expect(napDurationMinutes('abc', '14:00')).toBeUndefined();
  });
});

describe('useLogMeal', () => {
  it('returns mutation with mutate and isPending', () => {
    const resetForm = vi.fn();
    const { result } = renderHook(() => useLogMeal('stu1', resetForm), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('records real snake_case meal fields in the audit event', async () => {
    mockLogAuditEvent.mockClear();
    vi.mocked(logMeal).mockClear();
    const resetForm = vi.fn();
    const { result } = renderHook(() => useLogMeal('stu1', resetForm), { wrapper });
    result.current.mutate({
      meal_type: 'lunch',
      ate_amount: 'all',
      food_items: 'rice',
      notes: '',
    });
    await waitFor(() => expect(mockLogAuditEvent).toHaveBeenCalled());
    expect(mockLogAuditEvent.mock.calls[0][0]).toMatchObject({
      action: 'meal.logged',
      details: { mealType: 'lunch', ateAmount: 'all' },
    });
    expect(logMeal).toHaveBeenCalledWith(
      't1', 'stu1', '2026-08-21', '08:30:45', expect.any(Object), 'u1',
    );
    expect(tenantTodayMock).toHaveBeenCalledWith(
      'Pacific/Kiritimati',
      expect.any(Date),
    );
    expect(tenantWallClockTimeMock).toHaveBeenCalledWith(
      'Pacific/Kiritimati',
      expect.any(Date),
    );
  });
});

describe('useLogNap', () => {
  it('returns mutation object', () => {
    const resetForm = vi.fn();
    const { result } = renderHook(() => useLogNap('stu1', resetForm), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('records nap times and computed duration in the audit event', async () => {
    mockLogAuditEvent.mockClear();
    vi.mocked(logNap).mockClear();
    const resetForm = vi.fn();
    const { result } = renderHook(() => useLogNap('stu1', resetForm), { wrapper });
    result.current.mutate({
      nap_start: '13:00',
      nap_end: '14:30',
      quality: 'good',
      notes: '',
    });
    await waitFor(() => expect(mockLogAuditEvent).toHaveBeenCalled());
    expect(mockLogAuditEvent.mock.calls[0][0]).toMatchObject({
      action: 'nap.logged',
      details: { napStart: '13:00', napEnd: '14:30', duration: 90 },
    });
    expect(logNap).toHaveBeenCalledWith(
      't1', 'stu1', '2026-08-21', expect.any(Object), 'u1',
    );
  });
});
