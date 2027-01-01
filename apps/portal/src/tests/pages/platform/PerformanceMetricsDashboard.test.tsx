import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PlatformPerformance } from '@/hooks/usePlatformPerformance';

type Wire = PlatformPerformance;
const state: { data: Wire | undefined; error: Error | null; isLoading: boolean; refetch: () => void } = { data: undefined, error: null, isLoading: false, refetch: vi.fn() };
vi.mock('@/hooks/usePlatformPerformance', () => ({
  usePlatformPerformance: () => state,
  // The database-size read has its own tests (bindings-1/database-size).
  usePlatformDatabaseSize: () => ({ data: null, isPending: false, error: null, refetch: vi.fn() }),
}));

const api = vi.hoisted(() => ({
  get: vi.fn<(path: string) => Promise<{ data: Wire }>>(),
}));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: api.get } }));

vi.mock('recharts', () => {
  const none = () => null;
  return {
    ResponsiveContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    LineChart: none,
    Line: none,
    XAxis: none,
    YAxis: none,
    CartesianGrid: none,
    Tooltip: none,
    Legend: none,
  };
});

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div data-testid="layout">{children}</div>,
}));

import PerformanceMetricsDashboard from '@/pages/platform/PerformanceMetricsDashboard';

const telemetry: Wire = {
  telemetryAvailable: true,
  avgLatency: 123.6,
  totalRequests: 48210,
  avgErrorRate: 0.256,
  uptime: 99.95,
  hourlyData: [],
  endpoints: [
    { endpoint: '/attendance', avg_latency_ms: 80, p95_latency_ms: 210, p99_latency_ms: 450, request_count: 12000, error_rate: 0.2 },
  ],
  pageLoads: [{ page: 'Dashboard', avg_load_ms: 1400, first_contentful_paint: 600, time_to_interactive: 1900 }],
};

function httpError(status: number) {
  return Object.assign(new Error(`HTTP ${status}`), { response: { status } });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PerformanceMetricsDashboard />
    </QueryClientProvider>,
  );
}

function stat(title: string) {
  const el = screen.getByRole('heading', { name: title }).closest('.MuiPaper-root');
  if (!(el instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return el;
}

beforeEach(() => {
  api.get.mockReset();
  state.data = undefined;
  state.error = null;
  state.isLoading = false;
});

describe('PerformanceMetricsDashboard', () => {
  it('shows only a progress indicator while the hook is loading', async () => {
    state.isLoading = true;
    renderPage();
    expect(screen.getByRole('progressbar', { name: 'Loading performance metrics' })).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
    expect(screen.queryByText('Avg Latency')).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });

  it.each([404, 501])('does not probe even a configured %s response while telemetry is unavailable', async (status) => {
    api.get.mockRejectedValue(httpError(status));
    renderPage();
    expect(await screen.findByText('Telemetry unavailable')).toBeInTheDocument();
    expect(screen.getByText('Platform performance telemetry is not available for this deployment.')).toBeInTheDocument();
    expect(screen.queryByText('Avg Latency')).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('shows the load-failure state, not "unavailable", for any other failure', async () => {
    state.error = httpError(500);
    renderPage();
    expect(await screen.findByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('Telemetry unavailable')).toBeNull();
  });

  it('PB-01 retries a failed load with a keyboard-operable control', async () => {
    state.error = httpError(500);
    state.refetch = vi.fn();
    renderPage();
    const retry = await screen.findByRole('button', { name: /retry|try again/i });
    retry.focus();
    await userEvent.setup().keyboard('{Enter}');
    expect(state.refetch).toHaveBeenCalledOnce();
  });

  it('shows the headline latency, request, error-rate and uptime metrics', async () => {
    state.data = telemetry;
    renderPage();
    await screen.findByRole('heading', { name: 'Avg Latency' });
    expect(within(stat('Avg Latency')).getByText('124ms')).toBeInTheDocument();
    expect(within(stat('Total Requests (24h)')).getByText((48210).toLocaleString())).toBeInTheDocument();
    expect(within(stat('Error Rate')).getByText('0.26%')).toBeInTheDocument();
    expect(within(stat('Uptime')).getByText('99.95%')).toBeInTheDocument();
  });

  it('lists endpoint and page-load telemetry rows', async () => {
    state.data = telemetry;
    renderPage();
    const endpointRow = (await screen.findByText('/attendance')).closest('tr');
    const pageRow = screen.getByText('Dashboard').closest('tr');
    if (!endpointRow || !pageRow) throw new Error('missing rows');
    expect(within(endpointRow).getByText('80ms')).toBeInTheDocument();
    expect(within(endpointRow).getByText('210ms')).toBeInTheDocument();
    expect(within(endpointRow).getByText('450ms')).toBeInTheDocument();
    expect(within(endpointRow).getByText((12000).toLocaleString())).toBeInTheDocument();
    expect(within(endpointRow).getByText('0.2%')).toBeInTheDocument();
    expect(within(pageRow).getByText('1400ms')).toBeInTheDocument();
    expect(within(pageRow).getByText('600ms')).toBeInTheDocument();
    expect(within(pageRow).getByText('1900ms')).toBeInTheDocument();
  });

  it('J056 says "not measured" with the reason for every figure nothing stores', async () => {
    state.data = { ...telemetry, endpoints: [], pageLoads: [], avgLatency: null, totalRequests: null, avgErrorRate: null, uptime: null };
    renderPage();
    expect(await screen.findByText('No endpoint telemetry available yet')).toBeInTheDocument();
    expect(screen.getByText('Not measured: the platform stores no page-load timing.')).toBeInTheDocument();
    expect(within(stat('Uptime')).getByText('Not measured')).toBeInTheDocument();
    expect(within(stat('Uptime')).getByText('The platform stores no health-check history.')).toBeInTheDocument();
    ['Avg Latency', 'Total Requests (24h)', 'Error Rate'].forEach((title) => {
      expect(within(stat(title)).getByText('Not measured')).toBeInTheDocument();
      expect(within(stat(title)).getByText('No request was recorded to measure.')).toBeInTheDocument();
    });
    expect(screen.queryByText('N/A')).toBeNull();
  });

  it('J056 shows unmeasured percentiles as "not measured" with the reason, never a number', async () => {
    state.data = { ...telemetry, endpoints: [{ endpoint: '/x', avg_latency_ms: 5, p95_latency_ms: null, p99_latency_ms: null, request_count: 1, error_rate: 0 }] };
    renderPage();
    const row = (await screen.findByText('/x')).closest('tr');
    if (!row) throw new Error('missing row');
    expect(within(row).getAllByText('Not measured')).toHaveLength(2);
    expect(screen.getByText('P95 and P99 are not measured: the platform stores no latency distribution.')).toBeInTheDocument();
  });

  it('J056 shows a route with no sample as not measured, never 0ms or 0%', async () => {
    state.data = { ...telemetry, endpoints: [{ endpoint: '/y', avg_latency_ms: null, p95_latency_ms: null, p99_latency_ms: null, request_count: 0, error_rate: null }] };
    renderPage();
    const row = (await screen.findByText('/y')).closest('tr');
    if (!row) throw new Error('missing row');
    expect(within(row).getAllByText('Not measured')).toHaveLength(4);
    expect(within(row).queryByText(/0ms|0%/)).toBeNull();
  });

  it('J056 states a refusal as a refusal, not as a failed load or an unmeasured figure', async () => {
    state.error = httpError(403);
    renderPage();
    expect(await screen.findByText(
      'Your account is not allowed to see the performance figures. They stay refused until the signed operator roster has been recorded, which happens when the server starts or at an operator write.',
    )).toBeInTheDocument();
    expect(screen.queryByText('Not measured')).toBeNull();
  });
});
