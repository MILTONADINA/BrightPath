import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

import { RevenueTrendChart, RevenueByPlanChart, RevenueByCountryChart } from '@/pages/platform/RevenueChartsSection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RevenueTrendChart', () => {
  it('shows the monthly revenue title and no FX warning when no data has loaded', () => {
    wrap(<RevenueTrendChart monthlyRevenue={undefined} />);
    expect(screen.getByText('Monthly Revenue')).toBeTruthy();
    expect(screen.getByText('Revenue collected over the last 12 months')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the plan table headers and no plan rows when no plan data has loaded', () => {
    wrap(<RevenueByPlanChart revenueByPlan={undefined} />);
    expect(screen.getByText('Revenue by Plan')).toBeTruthy();
    expect(screen.getByText('Plan')).toBeTruthy();
    expect(screen.getByText('MRR')).toBeTruthy();
    // Only the header row renders.
    expect(screen.getAllByTestId('tablerow')).toHaveLength(1);
  });

  it('lists one row per plan with its tenant count', () => {
    wrap(<RevenueByPlanChart revenueByPlan={[
      { name: 'Growth', tier: 'growth', count: 2, revenue: '100.00' },
      { name: 'Starter', tier: 'starter', count: 7, revenue: '35.00' },
    ]} />);
    const rows = screen.getAllByTestId('tablerow');
    expect(rows).toHaveLength(3);
    expect(rows[1].textContent).toContain('Growth');
    expect(rows[1].textContent).toContain('2');
    expect(rows[2].textContent).toContain('Starter');
    expect(rows[2].textContent).toContain('7');
  });

  it('labels plan-catalog MRR in its canonical USD denomination', () => {
    wrap(<RevenueByPlanChart revenueByPlan={[
      { name: 'Growth', tier: 'growth', count: 2, revenue: '100.00' },
    ]} />);

    expect(screen.getByText('USD 100')).toBeTruthy();
  });

  it('shows the country table headers and no country rows when no data has loaded', () => {
    wrap(<RevenueByCountryChart revenueByCountry={undefined} />);
    expect(screen.getByText('Revenue by Country')).toBeTruthy();
    expect(screen.getByText('Country')).toBeTruthy();
    expect(screen.getAllByTestId('tablerow')).toHaveLength(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lists at most the top 10 countries', () => {
    const countries = Array.from({ length: 12 }, (_, i) => ({
      country: `Country${i + 1}`, count: i + 1, revenue: '1.00', currency: 'KES',
    }));
    wrap(<RevenueByCountryChart revenueByCountry={countries} />);
    // header + 10 data rows
    expect(screen.getAllByTestId('tablerow')).toHaveLength(11);
    expect(screen.getByText('Country10')).toBeTruthy();
    expect(screen.queryByText('Country11')).toBeNull();
  });

  it('warns when the monthly trend excludes a currency with no FX rate', () => {
    wrap(<RevenueTrendChart monthlyRevenue={[
      {
        month: '2026-07', revenue: '100.00', currency: 'KES',
        unconvertedCurrencies: ['GHS'],
      } as any,
    ]} />);

    expect(screen.getByRole('alert').textContent).toContain('GHS');
    expect(screen.getByRole('alert').textContent).toContain('FX rates');
  });

  it('warns when a country total excludes a currency with no FX rate', () => {
    wrap(<RevenueByCountryChart revenueByCountry={[
      {
        country: 'Ghana', count: 1, revenue: '0.00', currency: 'KES',
        unconvertedCurrencies: ['GHS'],
      } as any,
    ]} />);

    expect(screen.getByRole('alert').textContent).toContain('GHS');
    expect(screen.getByRole('alert').textContent).toContain('FX rates');
  });
});
