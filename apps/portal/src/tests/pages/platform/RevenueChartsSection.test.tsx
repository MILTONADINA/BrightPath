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
  it('renders RevenueTrendChart without crashing', () => {
    const { container } = wrap(<RevenueTrendChart monthlyRevenue={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('renders RevenueByPlanChart without crashing', () => {
    const { container } = wrap(<RevenueByPlanChart revenueByPlan={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('labels plan-catalog MRR in its canonical USD denomination', () => {
    wrap(<RevenueByPlanChart revenueByPlan={[
      { name: 'Growth', tier: 'growth', count: 2, revenue: '100.00' },
    ]} />);

    expect(screen.getByText('USD 100')).toBeTruthy();
  });

  it('renders RevenueByCountryChart without crashing', () => {
    const { container } = wrap(<RevenueByCountryChart revenueByCountry={undefined as any} />);
    expect(container).toBeTruthy();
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
