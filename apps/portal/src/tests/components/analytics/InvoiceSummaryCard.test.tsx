import { describe, it, expect, vi, beforeEach } from 'vitest';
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

vi.mock('@/lib/utils', () => ({
  formatCurrency: (n: number) => `KES ${n}`
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: (props: any) => <div data-testid="skeleton" {...props} />
}));

const useFeeCollectionMock = vi.fn();
vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  useFeeCollection: () => useFeeCollectionMock(),
}));

import { InvoiceSummaryCard } from '@/components/analytics/InvoiceSummaryCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('InvoiceSummaryCard', () => {
  beforeEach(() => {
    useFeeCollectionMock.mockReset();
  });

  it('renders a loading skeleton while fetching', () => {
    useFeeCollectionMock.mockReturnValue({ data: undefined, isLoading: true });
    wrap(<InvoiceSummaryCard />);
    expect(screen.getByTestId('skeleton')).toBeTruthy();
  });

  it('renders an empty state when there is no collection data', () => {
    useFeeCollectionMock.mockReturnValue({ data: null, isLoading: false });
    wrap(<InvoiceSummaryCard />);
    expect(screen.getByText(/Start generating invoices/i)).toBeTruthy();
  });

  it('renders real tenant-scoped status amounts (no fabricated figures)', () => {
    useFeeCollectionMock.mockReturnValue({
      data: {
        totalInvoiced: 1000,
        collectionRate: 60,
        statusBreakdown: { paid: 600, pending: 400, overdue: 0 },
      },
      isLoading: false,
    });
    wrap(<InvoiceSummaryCard />);
    expect(screen.getByText('Paid')).toBeTruthy();
    expect(screen.getByText('KES 600')).toBeTruthy();
    expect(screen.getByText('KES 400')).toBeTruthy();
    // The old hardcoded figures must be gone.
    expect(screen.queryByText('KES 890000')).toBeNull();
    expect(screen.queryByText(/234 invoices/)).toBeNull();
  });
});
