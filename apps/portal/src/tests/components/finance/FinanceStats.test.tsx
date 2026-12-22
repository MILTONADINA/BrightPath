import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/financial', () => ({
  fetchFinanceSummaryStats: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import FinanceStats from '@/components/finance/FinanceStats';
import { fetchFinanceSummaryStats } from '@/lib/api/financial';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FinanceStats', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchFinanceSummaryStats).mockResolvedValue({
      currency: 'KES', totalRevenue: '0.00', totalPending: '0.00',
      paidCount: 0, pendingCount: 0, overdueCount: 0, totalOutstanding: '0.00',
    });
  });

  it('fetches the summary once and shows four stat cards with zero paid and overdue counts', async () => {
    wrap(<FinanceStats />);
    const paid = (await screen.findByText('Paid Invoices')).closest('[data-testid="card"]');
    expect(paid).toHaveTextContent(/^Paid Invoices0$/);
    expect(screen.getByText('Overdue').closest('[data-testid="card"]')).toHaveTextContent(/^Overdue0$/);
    expect(screen.getByText('Total Revenue')).toBeInTheDocument();
    expect(screen.getByText('Outstanding')).toBeInTheDocument();
    expect(fetchFinanceSummaryStats).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders summary amounts in the backend-named currency', async () => {
    vi.mocked(fetchFinanceSummaryStats).mockResolvedValue({
      currency: 'GHS', totalRevenue: '9000.00', totalPending: '2500.00',
      paidCount: 4, pendingCount: 2, overdueCount: 1, totalOutstanding: '2500.00',
    });
    wrap(<FinanceStats />);
    expect(await screen.findByText('GH₵ 9,000')).toBeInTheDocument();
    expect(screen.getByText('GH₵ 2,500')).toBeInTheDocument();
  });

  it('shows loading without rendering financial values', () => {
    vi.mocked(fetchFinanceSummaryStats).mockImplementationOnce(
      () => new Promise(() => undefined),
    );
    wrap(<FinanceStats />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading finance statistics');
    expect(screen.queryByText('Paid Invoices')).not.toBeInTheDocument();
  });

  it('shows a retryable error without fabricating zero statistics', async () => {
    vi.mocked(fetchFinanceSummaryStats).mockRejectedValueOnce(new Error('offline'));
    wrap(<FinanceStats />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Finance statistics could not be loaded',
    );
    expect(screen.getByRole('button', { name: 'Retry finance statistics' })).toBeInTheDocument();
    expect(screen.queryByText('Paid Invoices')).not.toBeInTheDocument();
  });
});
