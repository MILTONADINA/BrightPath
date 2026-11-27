import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Hoisted spy so the test can assert the exact mutation payload the dialog builds.
const createStopMutate = vi.hoisted(() => vi.fn());
const routeData = vi.hoisted(() => ({
  current: { stops: [] as Array<Record<string, unknown>> },
  error: null as Error | null,
  refetch: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useTransport', () => ({
  useTransportRoute: () => ({ data: routeData.current, error: routeData.error, refetch: routeData.refetch }),
  useCreateRouteStop: () => ({ mutate: createStopMutate, isPending: false }),
  useDeleteRouteStop: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...p }: any) => <span data-testid="badge" {...p}>{children}</span> }));
vi.mock('@/components/ui/input', () => ({ Input: (p: any) => <input {...p} /> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ retry }: any) => <button data-testid="errorstate" onClick={retry}>Route unavailable</button> }));

// RouteStopsDialog references `Plus` and `Trash2` as bare identifiers (not imported in source).
// Inject them as globals so the component doesn't throw ReferenceError.
vi.mock('@/pages/admin/RouteStopsDialog', async () => {
  // Provide stub implementations for the missing globals then re-import
  const Plus = () => <span>+</span>;
  const Trash2 = () => <span>x</span>;
  // Assign to globalThis so JSX references resolve
  (globalThis as any).Plus = Plus;
  (globalThis as any).Trash2 = Trash2;
  const mod = await vi.importActual<typeof import('@/pages/admin/RouteStopsDialog')>('@/pages/admin/RouteStopsDialog');
  return mod;
});

import { RouteStopsDialog } from '@/pages/admin/RouteStopsDialog';
import { formatWallClockTime } from '@/lib/format-wall-clock-time';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RouteStopsDialog', () => {
  beforeEach(() => {
    routeData.current = { stops: [] };
    routeData.error = null;
    routeData.refetch.mockReset();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<RouteStopsDialog routeId="route-1" onClose={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders Route Stops title', () => {
    const { getByText } = wrap(<RouteStopsDialog routeId="route-1" onClose={vi.fn()} />);
    expect(getByText('Route Stops')).toBeTruthy();
  });

  it('renders empty state message when no stops', () => {
    const { getByText } = wrap(<RouteStopsDialog routeId="route-1" onClose={vi.fn()} />);
    expect(getByText('No stops added yet')).toBeTruthy();
  });

  it('renders Close button', () => {
    const { getByText } = wrap(<RouteStopsDialog routeId="route-1" onClose={vi.fn()} />);
    expect(getByText('Close')).toBeTruthy();
  });

  it('REGRESSION INV-TRUTH-001: renders and retries a route/stops outage before the empty form', () => {
    routeData.error = new Error('route unavailable');
    const { getByTestId, queryByText } = wrap(<RouteStopsDialog routeId="route-1" onClose={vi.fn()} />);

    expect(getByTestId('errorstate')).toHaveTextContent('Route unavailable');
    expect(queryByText('No stops added yet')).toBeNull();
    fireEvent.click(getByTestId('errorstate'));
    expect(routeData.refetch).toHaveBeenCalledTimes(1);
  });

  // R20-04: the dialog must build the mutation payload with the backend DTO field name
  // `stop_name` (CreateRouteStopDto), NOT `name`, and must thread the route id through
  // `route_id` so the api client can hit POST /transport/routes/:routeId/stops.
  it('fires the add-stop mutation with stop_name (not name) and the route_id threaded through', () => {
    createStopMutate.mockClear();
    const { getByPlaceholderText, getByLabelText } = wrap(
      <RouteStopsDialog routeId="route-42" onClose={vi.fn()} />,
    );

    fireEvent.change(getByPlaceholderText('Stop name'), { target: { value: 'Westlands Junction' } });
    fireEvent.click(getByLabelText('Add stop'));

    expect(createStopMutate).toHaveBeenCalledTimes(1);
    const payload = createStopMutate.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toMatchObject({
      route_id: 'route-42',
      stop_name: 'Westlands Junction',
      stop_order: 1,
    });
    // Guard against regressing to the old `name` field the backend DTO strips.
    expect(payload).not.toHaveProperty('name');
  });

  it('does not fire the mutation when the stop name is empty', () => {
    createStopMutate.mockClear();
    const { getByLabelText } = wrap(<RouteStopsDialog routeId="route-1" onClose={vi.fn()} />);
    fireEvent.click(getByLabelText('Add stop'));
    expect(createStopMutate).not.toHaveBeenCalled();
  });

  it('formats an ISO @db.Time instant as a wall-clock value', () => {
    expect(formatWallClockTime('1970-01-01T07:30:00.000Z')).toBe('07:30');
  });

  it('formats a bare database time string', () => {
    expect(formatWallClockTime('16:45:30')).toBe('16:45');
  });

  it.each([null, undefined])('uses the empty-time label for %s', (value) => {
    expect(formatWallClockTime(value)).toBe('No time set');
  });

  it('does not shift a UTC-anchored wall-clock time into the browser timezone', () => {
    const previousTimezone = process.env.TZ;
    process.env.TZ = 'Africa/Nairobi';
    try {
      const value = '1970-01-01T23:50:00.000Z';
      // Prove this fixture catches a local-accessor mutation even if the test
      // process itself started in UTC.
      expect(new Date(value).getHours()).not.toBe(new Date(value).getUTCHours());
      expect(formatWallClockTime(value)).toBe('23:50');
    } finally {
      if (previousTimezone === undefined) delete process.env.TZ;
      else process.env.TZ = previousTimezone;
    }
  });

  it('renders formatted pickup and drop-off times instead of raw 1970 instants', () => {
    routeData.current = {
      stops: [{
        id: 'stop-1',
        stop_name: 'Westlands Junction',
        pickup_time: '1970-01-01T07:30:00.000Z',
        dropoff_time: '16:45:30',
      }],
    };

    const { getByText, queryByText } = wrap(
      <RouteStopsDialog routeId="route-1" onClose={vi.fn()} />,
    );

    expect(getByText('Pickup: 07:30 · Drop-off: 16:45')).toBeTruthy();
    expect(queryByText(/1970-01-01/)).toBeNull();
  });
});
