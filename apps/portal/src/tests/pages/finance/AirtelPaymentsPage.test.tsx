import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const airtelPage = vi.hoisted(() => ({
  paymentId: null as string | null,
  statusError: null as Error | null,
  refetchStatus: vi.fn(),
  statusIds: [] as Array<string | null>,
}));

const providerOutcome = vi.hoisted(() => ({
  checkStatus: vi.fn(async () => 'CONFIRMED' as const),
}));

// FR-010: ProviderOutcomePanel reconciles through the backend by reference,
// not through the page's status query, so pin that boundary for this test.
vi.mock('@/components/ux/ux-provider-outcome', async () => {
  const actual = await vi.importActual<typeof import('@/components/ux/ux-provider-outcome')>('@/components/ux/ux-provider-outcome');
  return { ...actual, checkFinancePaymentStatus: providerOutcome.checkStatus };
});

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(airtelPage.paymentId ? { id: airtelPage.paymentId } : {}), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useAirtelMoney', () => ({
  useAirtelPaymentStatus: (id: string | null) => {
    airtelPage.statusIds.push(id);
    return { data: [], isLoading: false, error: airtelPage.statusError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: airtelPage.refetchStatus };
  }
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
  it('without ?id asks for a payment ID, queries status with null, and offers no provider check', () => {
    airtelPage.statusIds = [];
    const view = wrap(<AirtelPaymentsPage />);
    expect(view.getByText('Enter a payment ID to track')).toBeTruthy();
    expect(airtelPage.statusIds.length).toBeGreaterThan(0);
    expect(airtelPage.statusIds.every((id) => id === null)).toBe(true);
    expect(view.queryByRole('button', { name: 'Check status' })).toBeNull();
    expect(providerOutcome.checkStatus).not.toHaveBeenCalled();
  });

  it('surfaces a status outage for a routed payment instead of claiming it is absent', async () => {
    airtelPage.paymentId = 'pay-1';
    airtelPage.statusError = new Error('status unavailable');
    airtelPage.refetchStatus.mockClear();
    providerOutcome.checkStatus.mockClear();
    providerOutcome.checkStatus.mockResolvedValue('CONFIRMED');
    const view = wrap(<AirtelPaymentsPage />);

    // FR-010: a routed payment whose status cannot be read is reconciled by
    // its original reference; the page never claims it does not exist.
    expect(view.getByRole('heading', { name: 'We could not confirm this yet' })).toBeTruthy();
    expect(view.getByText('pay-1')).toBeTruthy();
    expect(view.queryByText('No Payment Selected')).toBeNull();

    fireEvent.click(view.getByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(providerOutcome.checkStatus).toHaveBeenCalledWith('pay-1'));
    await waitFor(() => expect(view.getByText('Confirmed. This was recorded.')).toBeTruthy());
    await waitFor(() => expect(airtelPage.refetchStatus).toHaveBeenCalledTimes(1));
    airtelPage.paymentId = null;
    airtelPage.statusError = null;
  });
});
