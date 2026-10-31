/**
 * Retry safety: the trip intent_id is minted at submit time (mutation variables),
 * never inside mutationFn, so a React Query retry re-sends the same intent.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

vi.mock('@/lib/api/transport', () => ({
  createTransportTrip: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 'tenant1' } }),
}));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import * as transportApi from '@/lib/api/transport';
import { useScheduleTrip, withTripIntent } from '@/hooks/useTransport/vehicles-trips-fuel';

const draft = {
  vehicle_id: 'v1',
  trip_date: '2026-04-07',
  purpose: 'morning_pickup',
  status: 'scheduled' as const,
};

describe('useScheduleTrip intent idempotency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(transportApi.createTransportTrip).mockResolvedValue({ id: 'trip1' } as Awaited<
      ReturnType<typeof transportApi.createTransportTrip>
    >);
  });

  it('sends the same intent_id when mutationFn runs twice with the same variables', async () => {
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client }, children);
    const { result } = renderHook(() => useScheduleTrip(), { wrapper });

    const variables = withTripIntent(draft);
    await act(async () => {
      await result.current.mutateAsync(variables);
      await result.current.mutateAsync(variables);
    });

    const calls = vi.mocked(transportApi.createTransportTrip).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][1].intent_id).toBe(variables.intent_id);
    expect(calls[1][1].intent_id).toBe(calls[0][1].intent_id);
  });

  it('mints the intent at submit, once per mutate call', () => {
    const a = withTripIntent(draft);
    const b = withTripIntent(draft);
    expect(a.intent_id).not.toBe(b.intent_id);
    expect(withTripIntent({ ...draft, intent_id: 'fixed' }).intent_id).toBe('fixed');
  });
});
