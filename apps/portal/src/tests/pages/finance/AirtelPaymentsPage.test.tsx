import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const airtelPage = vi.hoisted(() => ({
  paymentId: null as string | null,
  statusError: null as Error | null,
  refetchStatus: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(airtelPage.paymentId ? { id: airtelPage.paymentId } : {}), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useAirtelMoney', () => ({
  useAirtelPaymentStatus: () => ({ data: [], isLoading: false, error: airtelPage.statusError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: airtelPage.refetchStatus })
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import AirtelPaymentsPage from '@/pages/finance/AirtelPaymentsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AirtelPaymentsPage', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AirtelPaymentsPage />);
    expect(container).toBeTruthy();
  });

  it('surfaces a status outage for a routed payment instead of claiming it is absent', () => {
    airtelPage.paymentId = 'pay-1';
    airtelPage.statusError = new Error('status unavailable');
    airtelPage.refetchStatus.mockClear();
    const view = wrap(<AirtelPaymentsPage />);

    expect(view.getByText('Payment status unavailable')).toBeTruthy();
    expect(view.queryByText('No Payment Selected')).toBeNull();
    fireEvent.click(view.getByText('Retry status'));
    expect(airtelPage.refetchStatus).toHaveBeenCalledTimes(1);
    airtelPage.paymentId = null;
    airtelPage.statusError = null;
  });
});
