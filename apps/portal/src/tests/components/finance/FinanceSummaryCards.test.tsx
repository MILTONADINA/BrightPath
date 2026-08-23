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
  it('renders FinanceSummaryCards without crashing', () => {
    const { container } = wrap(<FinanceSummaryCards />);
    expect(container).toBeTruthy();
  });

  it('renders summary amounts in the backend-named currency', async () => {
    vi.mocked(fetchFinanceSummaryStats).mockResolvedValue({
      currency: 'NGN', totalRevenue: 12500, totalPending: 3000,
      paidCount: 2, pendingCount: 1, overdueCount: 0, totalOutstanding: 3000,
    });
    wrap(<FinanceSummaryCards />);
    expect(await screen.findByText('₦ 12,500')).toBeInTheDocument();
    expect(screen.getByText('₦ 3,000')).toBeInTheDocument();
  });
});
