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

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

import { FinanceSummaryCards } from '@/components/finance/FinanceSummaryCards';
import { fetchFinanceSummaryStats } from '@/lib/api/financial';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FinanceSummaryCards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchFinanceSummaryStats).mockResolvedValue({
      currency: 'KES', totalRevenue: '0.00', totalPending: '0.00',
      paidCount: 0, pendingCount: 0, overdueCount: 0, totalOutstanding: '0.00',
    });
  });

  it('fetches the summary once and renders four titled cards with the paid and pending counts', async () => {
    vi.mocked(fetchFinanceSummaryStats).mockResolvedValue({
      currency: 'KES', totalRevenue: '0.00', totalPending: '0.00',
      paidCount: 7, pendingCount: 3, overdueCount: 0, totalOutstanding: '0.00',
    });
    wrap(<FinanceSummaryCards />);
    const paid = await screen.findByText('Paid Invoices');
    expect(fetchFinanceSummaryStats).toHaveBeenCalledTimes(1);
    expect(screen.getAllByTestId('card').map((c) => c.querySelector('[data-testid="cardtitle"]')?.textContent)).toEqual([
      'Total Revenue', 'Pending Amount', 'Paid Invoices', 'Pending Invoices',
    ]);
    expect(paid.closest('[data-testid="card"]')).toHaveTextContent('7');
    expect(screen.getByText('Pending Invoices').closest('[data-testid="card"]')).toHaveTextContent('3');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders summary amounts in the backend-named currency', async () => {
    vi.mocked(fetchFinanceSummaryStats).mockResolvedValue({
      currency: 'NGN', totalRevenue: '12500.00', totalPending: '3000.00',
      paidCount: 2, pendingCount: 1, overdueCount: 0, totalOutstanding: '3000.00',
    });
    wrap(<FinanceSummaryCards />);
    expect(await screen.findByText('₦ 12,500')).toBeInTheDocument();
    expect(screen.getByText('₦ 3,000')).toBeInTheDocument();
  });

  it('keeps financial cards hidden while the summary is loading', () => {
    vi.mocked(fetchFinanceSummaryStats).mockImplementationOnce(
      () => new Promise(() => undefined),
    );
    wrap(<FinanceSummaryCards />);

    expect(screen.getAllByTestId('skeleton')).toHaveLength(4);
    expect(screen.queryByText('Paid Invoices')).not.toBeInTheDocument();
  });

  it('shows a retryable error without fabricating zero summary values', async () => {
    vi.mocked(fetchFinanceSummaryStats).mockRejectedValueOnce(new Error('offline'));
    wrap(<FinanceSummaryCards />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Finance summary could not be loaded',
    );
    expect(screen.getByRole('button', { name: 'Retry finance summary' })).toBeInTheDocument();
    expect(screen.queryByText('Paid Invoices')).not.toBeInTheDocument();
  });
});
