import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const fetchNextPage = vi.fn();
let paymentsResult: {
  data: any;
  isLoading: boolean;
  isError?: boolean;
  hasNextPage?: boolean;
} = { data: null, isLoading: true };
vi.mock('@/hooks/useFees', () => ({
  usePayments: () => ({
    ...paymentsResult,
    error: null,
    refetch: vi.fn(),
    fetchNextPage,
    isFetchingNextPage: false,
  })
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/fees/PaymentExportDialog', () => ({
  PaymentExportDialog: (props: any) => <div data-testid="PaymentExportDialog">{props.children || 'PaymentExportDialog'}</div>
}));

import { PaymentsTab } from '@/components/fees/PaymentsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentsTab', () => {
  it('shows a loading message and neither rows nor the empty state while payments load', () => {
    paymentsResult = { data: null, isLoading: true };
    wrap(<PaymentsTab />);
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByText('No Payments')).not.toBeInTheDocument();
    expect(screen.queryByText('Payment Ref')).not.toBeInTheDocument();
  });

  it('shows the No Payments empty state for an empty first page', () => {
    paymentsResult = { data: [], isLoading: false, isError: false, hasNextPage: false };
    wrap(<PaymentsTab />);
    expect(screen.getByText('No Payments')).toBeInTheDocument();
    expect(screen.getByText('Payments will appear here once students make payments')).toBeInTheDocument();
    expect(screen.queryByText('Payment Ref')).not.toBeInTheDocument();
  });

  it('renders each payment in its stored currency', () => {
    paymentsResult = {
      isLoading: false,
      data: [{
        id: 'p1', amount: '7500.00', currency: 'NGN', payment_reference: 'REF-1',
        payment_method: 'cash', status: 'completed', payment_date: '2026-08-01T10:00:00Z',
      }],
    };
    wrap(<PaymentsTab />);
    expect(screen.getByText('₦ 7,500')).toBeInTheDocument();
    expect(screen.queryByText(/KES 7,500/)).toBeNull();
  });

  it('offers and follows the server continuation for older payments', () => {
    fetchNextPage.mockClear();
    paymentsResult = { data: [{
      id: 'p1', amount: '10.00', currency: 'KES', payment_reference: 'REF-1',
      payment_method: 'cash', status: 'completed', payment_date: '2026-08-01',
    }], isLoading: false, hasNextPage: true, isError: false };
    wrap(<PaymentsTab />);
    fireEvent.click(screen.getByText('Load older payments'));
    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });
});
