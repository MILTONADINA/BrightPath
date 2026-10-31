/**
 * A manual re-click of "Schedule Trip" after a timeout must re-send the same
 * intent_id (the backend replays the committed trip); only a success - or an
 * edit that makes it a different request - mints a new one.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Trip = { vehicle_id: string; trip_date: string; intent_id?: string };
type MutateOptions = { onSuccess?: () => void };

const hoisted = vi.hoisted(() => ({
  mutate: vi.fn(),
  isPending: { value: false },
  dialog: { current: null as null | Record<string, unknown> },
}));

const readResult = { data: [], isLoading: false, error: null, refetch: vi.fn() };
vi.mock('@/hooks/useTransport', () => ({
  useTransportOfficerStats: () => readResult,
  useVehicles: () => readResult,
  useTransportRoutes: () => readResult,
  useTransportTrips: () => readResult,
  useFuelLogs: () => readResult,
  useScheduleTrip: () => ({ mutate: hoisted.mutate, isPending: hoisted.isPending.value }),
  useUpdateTripStatus: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ formatCurrency: String }) }));
vi.mock('@/lib/api/transport', () => ({
  TRANSPORT_TRIPS_AVAILABLE: true,
  TRANSPORT_FUEL_AVAILABLE: true,
}));
vi.mock('@/pages/support/transport/TransportTabContent', () => ({
  TransportTabContent: () => null,
}));
vi.mock('@/pages/support/transport/ScheduleTripDialog', () => ({
  ScheduleTripDialog: (props: Record<string, unknown>) => {
    hoisted.dialog.current = props;
    return null;
  },
}));

import TransportOfficerDashboard from '@/pages/support/transport/Dashboard';

const dialog = () => hoisted.dialog.current as {
  onSchedule: () => void;
  setNewTrip: (trip: Record<string, unknown>) => void;
};
const fill = () =>
  act(() =>
    dialog().setNewTrip({
      vehicle_id: 'v1',
      route_id: '',
      trip_date: '2026-10-19',
      purpose: 'morning',
      status: 'scheduled',
    }),
  );
const submit = () => act(() => dialog().onSchedule());
const sent = (call: number) => hoisted.mutate.mock.calls[call][0] as Trip;

describe('Schedule Trip keeps one intent per pending submission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hoisted.isPending.value = false;
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TransportOfficerDashboard />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  });

  it('sends the same intent_id for two clicks before success, a new one after success', async () => {
    await fill();
    await submit();
    await submit();
    expect(hoisted.mutate).toHaveBeenCalledTimes(2);
    expect(sent(0).intent_id).toBeTruthy();
    expect(sent(1).intent_id).toBe(sent(0).intent_id);

    // The server confirmed: the intent is spent.
    const options = hoisted.mutate.mock.calls[1][1] as MutateOptions;
    await act(async () => options.onSuccess?.());
    await fill();
    await submit();
    expect(hoisted.mutate).toHaveBeenCalledTimes(3);
    expect(sent(2).intent_id).toBeTruthy();
    expect(sent(2).intent_id).not.toBe(sent(0).intent_id);
  });

  it('mints a new intent when the form is edited, because it is a different request', async () => {
    await fill();
    await submit();
    await act(async () => dialog().setNewTrip({ vehicle_id: 'v2', route_id: '', trip_date: '2026-10-19', purpose: 'morning', status: 'scheduled' }));
    await submit();
    expect(sent(1).intent_id).not.toBe(sent(0).intent_id);
  });

  it('does not submit again while the mutation is pending', async () => {
    await fill();
    hoisted.isPending.value = true;
    await fill();
    await submit();
    expect(hoisted.mutate).not.toHaveBeenCalled();
  });
});
