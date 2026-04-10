/**
 * Tests for useScheduling hooks
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/scheduling', () => ({
  fetchScheduleClasses: vi.fn().mockResolvedValue([{ id: 'c1', name: 'Grade 1' }]),
  fetchScheduleSubjects: vi.fn().mockResolvedValue([{ id: 's1', name: 'Math' }]),
  fetchScheduleTeachers: vi.fn().mockResolvedValue([{ id: 't1', name: 'Teacher A' }]),
  fetchScheduleRooms: vi.fn().mockResolvedValue([{ id: 'r1', name: 'Room 101' }]),
  fetchTimetableSlots: vi.fn().mockResolvedValue([{ id: 'sl1', day: 'Monday' }]),
  fetchTransportRoutes: vi.fn().mockResolvedValue([{ id: 'tr1', name: 'Route A' }]),
  fetchTransportVehicles: vi.fn().mockResolvedValue([{ id: 'v1', plate: 'KCA 001A' }]),
  fetchTransportAssignments: vi.fn().mockResolvedValue([{ id: 'a1' }]),
}));

import {
  useScheduleClasses,
  useScheduleSubjects,
  useScheduleTeachers,
  useScheduleRooms,
  useTimetableSlots,
  useTransportRoutes,
  useTransportVehicles,
  useTransportAssignments,
} from '@/hooks/useScheduling';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useScheduleClasses', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useScheduleClasses(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches classes when tenantId is provided', async () => {
    const { result } = renderHook(() => useScheduleClasses('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'c1', name: 'Grade 1' }]);
  });
});

describe('useScheduleSubjects', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useScheduleSubjects(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches subjects when tenantId is provided', async () => {
    const { result } = renderHook(() => useScheduleSubjects('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 's1', name: 'Math' }]);
  });
});

describe('useScheduleTeachers', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useScheduleTeachers(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches teachers when tenantId is provided', async () => {
    const { result } = renderHook(() => useScheduleTeachers('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 't1', name: 'Teacher A' }]);
  });
});

describe('useScheduleRooms', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useScheduleRooms(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches rooms when tenantId is provided', async () => {
    const { result } = renderHook(() => useScheduleRooms('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'r1', name: 'Room 101' }]);
  });
});

describe('useTimetableSlots', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useTimetableSlots(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches slots when tenantId is provided', async () => {
    const { result } = renderHook(() => useTimetableSlots('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'sl1', day: 'Monday' }]);
  });
});

describe('useTransportRoutes', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useTransportRoutes(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches routes when tenantId is provided', async () => {
    const { result } = renderHook(() => useTransportRoutes('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'tr1', name: 'Route A' }]);
  });
});

describe('useTransportVehicles', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useTransportVehicles(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches vehicles when tenantId is provided', async () => {
    const { result } = renderHook(() => useTransportVehicles('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'v1', plate: 'KCA 001A' }]);
  });
});

describe('useTransportAssignments', () => {
  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useTransportAssignments(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches assignments when tenantId is provided', async () => {
    const { result } = renderHook(() => useTransportAssignments('ten1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'a1' }]);
  });
});
