import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'owner' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="card-content" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="card-header" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="card-title" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="card-description" {...p}>{children}</div>,
}));

vi.mock('recharts', () => ({
  LineChart: ({ children }: any) => <div data-testid="line-chart">{children}</div>,
  Line: () => <div data-testid="line" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="cartesian-grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  ResponsiveContainer: ({ children }: any) => <div data-testid="responsive-container">{children}</div>,
  Legend: () => <div data-testid="legend" />,
}));

import { RevenueForecastCard } from '@/components/owner/billing/RevenueForecastCard';
import {
  buildRevenueForecastModel,
  projectRevenueForecastPoints,
} from '@/components/owner/billing/revenue-forecast-model';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const mockInvoices: any[] = [
  { id: 'i1', paid_date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), amount: '10000.00', currency: 'NGN', status: 'paid' },
  { id: 'i2', paid_date: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(), amount: '12000.00', currency: 'NGN', status: 'paid' },
  { id: 'i3', paid_date: new Date().toISOString(), amount: '15000.00', currency: 'NGN', status: 'paid' },
];

describe('RevenueForecastCard', () => {
  it('renders without crashing (empty invoices)', () => {
    render(wrap(<RevenueForecastCard invoices={[]} />));
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Revenue Forecast title', () => {
    render(wrap(<RevenueForecastCard invoices={[]} />));
    expect(screen.getByText('Revenue Forecast')).toBeTruthy();
  });

  it('shows description about projected revenue', () => {
    render(wrap(<RevenueForecastCard invoices={[]} />));
    expect(screen.getByText(/Projected revenue/i)).toBeTruthy();
  });

  it('shows Next Month metric label', () => {
    render(wrap(<RevenueForecastCard invoices={[]} />));
    expect(screen.getByText('Next Month')).toBeTruthy();
  });

  it('shows Next 3 Months metric label', () => {
    render(wrap(<RevenueForecastCard invoices={[]} />));
    expect(screen.getByText('Next 3 Months')).toBeTruthy();
  });

  it('shows Next 6 Months metric label', () => {
    render(wrap(<RevenueForecastCard invoices={[]} />));
    expect(screen.getByText('Next 6 Months')).toBeTruthy();
  });

  it('renders chart container', () => {
    render(wrap(<RevenueForecastCard invoices={[]} />));
    expect(screen.getByTestId('responsive-container')).toBeTruthy();
  });

  it('renders line chart with invoice data', () => {
    render(wrap(<RevenueForecastCard invoices={mockInvoices} />));
    expect(screen.getByTestId('line-chart')).toBeTruthy();
  });

  it('shows the invoice rows currency in metrics', () => {
    render(wrap(<RevenueForecastCard invoices={mockInvoices} />));
    const ngn = screen.getAllByText(/^₦ /);
    expect(ngn.length).toBeGreaterThanOrEqual(3);
  });

  it('shows footnote about forecast basis', () => {
    render(wrap(<RevenueForecastCard invoices={[]} />));
    expect(screen.getByText(/Forecast based on historical/i)).toBeTruthy();
  });

  it('renders with non-empty invoices without crashing', () => {
    render(wrap(<RevenueForecastCard invoices={mockInvoices} />));
    expect(screen.getByText('Revenue Forecast')).toBeTruthy();
  });

  it('renders two Line chart elements (actual + forecast)', () => {
    render(wrap(<RevenueForecastCard invoices={mockInvoices} />));
    const lines = screen.getAllByTestId('line');
    expect(lines.length).toBe(2);
  });

  it('fails closed instead of forecasting across mixed currencies', () => {
    render(wrap(<RevenueForecastCard invoices={[
      { ...mockInvoices[0], id: 'kes', currency: 'KES' },
      { ...mockInvoices[1], id: 'ngn', currency: 'NGN' },
    ]} />));

    expect(screen.getByText(/Forecast unavailable/)).toBeTruthy();
    expect(screen.getAllByText('Amount unavailable')).toHaveLength(3);
  });

  it('does not render Infinity/NaN when the trailing baseline month has zero revenue', () => {
    // Only the current month has revenue; the baseline month (2 months ago) is 0.
    // The buggy growthRate = (current - 0) / 0 = Infinity would render an infinite amount.
    const zeroBaselineInvoices: any[] = [
      { id: 'z1', paid_date: new Date().toISOString(), amount: '50000.00', currency: 'NGN', status: 'paid' },
    ];
    render(wrap(<RevenueForecastCard invoices={zeroBaselineInvoices} />));
    expect(screen.queryByText(/Infinity/)).toBeNull();
    expect(screen.queryByText(/NaN/)).toBeNull();

    // Forecast metrics must be finite amounts in the invoice rows currency.
    const ngnNodes = screen.getAllByText(/^₦ /);
    expect(ngnNodes.length).toBeGreaterThanOrEqual(3);
    for (const node of ngnNodes) {
      const numeric = Number((node.textContent || '').replace(/[^0-9.-]/g, ''));
      expect(Number.isFinite(numeric)).toBe(true);
    }
  });

  it('keeps growth, forecast multiplication, and metric sums in minor units', () => {
    const now = new Date(2026, 7, 27, 12);
    const invoices: any[] = [
      { id: 'm1', status: 'paid', amount: '100.00', paid_date: new Date(2026, 5, 15, 12).toISOString() },
      { id: 'm2', status: 'paid', amount: '110.00', paid_date: new Date(2026, 6, 15, 12).toISOString() },
      { id: 'm3', status: 'paid', amount: '121.00', paid_date: new Date(2026, 7, 15, 12).toISOString() },
    ];

    const model = buildRevenueForecastModel(invoices, now);

    expect(model.points.slice(-6, -3).map((point) => point.forecast)).toEqual([
      '146.41',
      '177.16',
      '214.36',
    ]);
    expect(model.metrics).toEqual({
      nextMonth: '146.41',
      next3Months: '537.93',
      next6Months: '1490.92',
    });
  });

  it('rejects a numeric invoice amount before forecast arithmetic', () => {
    expect(() => buildRevenueForecastModel([{
      id: 'bad',
      status: 'paid',
      amount: 9007199254740992,
      paid_date: new Date(2026, 7, 15, 12).toISOString(),
    } as any], new Date(2026, 7, 27, 12))).toThrow(/exact amount/);
  });

  it('preserves money above MAX_SAFE_INTEGER and omits only its chart projection', () => {
    const model = buildRevenueForecastModel([{
      id: 'huge',
      status: 'paid',
      amount: '9007199254740993.01',
      paid_date: new Date(2026, 7, 15, 12).toISOString(),
    } as any], new Date(2026, 7, 27, 12));

    expect(model.metrics.nextMonth).toBe('9457559217478042.66');
    const chart = projectRevenueForecastPoints(model.points);
    expect(chart[5].chartActual).toBeNull();
    expect(chart[6].chartForecast).toBeNull();
  });
});
