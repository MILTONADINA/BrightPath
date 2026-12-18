import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PlatformPerformance } from '@/hooks/usePlatformPerformance';

type Wire = Partial<Omit<PlatformPerformance, 'telemetryAvailable' | 'unavailableReason'>>;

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
});

describe('PerformanceMetricsDashboard', () => {
  it('reads GET /platform/performance and shows only a progress indicator meanwhile', async () => {
    api.get.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/platform/performance'));
    expect(screen.queryByText('Avg Latency')).toBeNull();
  });

  it.each([404, 501])('shows "Telemetry unavailable" (no metrics) when the endpoint answers %s', async (status) => {
    api.get.mockRejectedValue(httpError(status));
    renderPage();
    expect(await screen.findByText('Telemetry unavailable')).toBeInTheDocument();
    expect(screen.getByText('Platform performance telemetry is not configured for this deployment.')).toBeInTheDocument();
    expect(screen.queryByText('Avg Latency')).toBeNull();
  });

  it('shows the load-failure state, not "unavailable", for any other failure', async () => {
    api.get.mockRejectedValue(httpError(500));
    renderPage();
    expect(await screen.findByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('Telemetry unavailable')).toBeNull();
  });

  it('shows the headline latency, request, error-rate and uptime metrics', async () => {
    api.get.mockResolvedValue({ data: telemetry });
    renderPage();
    await screen.findByRole('heading', { name: 'Avg Latency' });
    expect(within(stat('Avg Latency')).getByText('124ms')).toBeInTheDocument();
    expect(within(stat('Total Requests (24h)')).getByText((48210).toLocaleString())).toBeInTheDocument();
    expect(within(stat('Error Rate')).getByText('0.26%')).toBeInTheDocument();
    expect(within(stat('Uptime')).getByText('99.95%')).toBeInTheDocument();
  });

  it('lists endpoint and page-load telemetry rows', async () => {
    api.get.mockResolvedValue({ data: telemetry });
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

  it('shows N/A and the empty-table messages when the endpoint returns no data, never invented numbers', async () => {
    api.get.mockResolvedValue({ data: {} });
    renderPage();
    expect(await screen.findByText('No endpoint telemetry available yet')).toBeInTheDocument();
    expect(screen.getByText('No page-load telemetry available yet')).toBeInTheDocument();
    ['Avg Latency', 'Total Requests (24h)', 'Error Rate', 'Uptime'].forEach((title) =>
      expect(within(stat(title)).getByText('N/A')).toBeInTheDocument(),
    );
  });
});
