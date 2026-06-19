/**
 * Tests for useSports hooks
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sports', () => ({
  fetchSportsStats: vi.fn().mockResolvedValue({ totalTeams: 5, upcomingEvents: 3, activeSports: 4 }),
  fetchSportsTeams: vi.fn().mockResolvedValue([
    { id: 'tm1', name: 'Lions FC', sport: 'football' },
  ]),
  fetchSportsEvents: vi.fn().mockResolvedValue([
    { id: 'ev1', title: 'Inter-school Cup', upcoming: true },
  ]),
  createSportsEvent: vi.fn().mockResolvedValue({ id: 'ev2', title: 'New Event' }),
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

import * as sportsApi from '@/lib/api/sports';
import {
  useSportsStats,
  useSportsTeams,
  useSportsEvents,
  useCreateSportsEvent,
} from '@/hooks/useSports';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSportsStats', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useSportsStats(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('fetches sports stats', async () => {
    const { result } = renderHook(() => useSportsStats(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual({ totalTeams: 5, upcomingEvents: 3, activeSports: 4 });
  });
});

describe('useSportsTeams', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useSportsTeams(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('fetches sports teams', async () => {
    const { result } = renderHook(() => useSportsTeams(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'tm1', name: 'Lions FC', sport: 'football' }]);
  });
});

describe('useSportsEvents', () => {
  it('fetches upcoming events by default', async () => {
    const { result } = renderHook(() => useSportsEvents(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'ev1', title: 'Inter-school Cup', upcoming: true }]);
  });

  it('accepts upcoming=false param', async () => {
    const { result } = renderHook(() => useSportsEvents(false), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBeDefined();
  });

  it('accepts optional limit param', async () => {
    const { result } = renderHook(() => useSportsEvents(true, 5), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBeDefined();
  });
});

describe('useCreateSportsEvent', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useCreateSportsEvent(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useCreateSportsEvent(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });

  it('passes (tenant_id, input) so the real event payload is NOT dropped', async () => {
    const { result } = renderHook(() => useCreateSportsEvent(), { wrapper });
    const input = {
      teamId: 'tm1',
      eventType: 'match',
      sport: 'football',
      opponent: 'Rivals FC',
      venue: 'Main Pitch',
      date: '2026-07-01',
    };
    await result.current.mutateAsync(input);
    // Regression: the hook MUST pass tenant_id first and the real input second.
    // Before the fix, createSportsEvent took a single param, so the tenant UUID
    // bound to `input` and the event payload was silently discarded.
    expect(sportsApi.createSportsEvent).toHaveBeenCalledWith('ten1', input);
  });
});
