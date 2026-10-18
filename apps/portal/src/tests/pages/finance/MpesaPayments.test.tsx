import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mpesa = vi.hoisted(() => ({
  mutate: vi.fn(),
  statusError: null as Error | null,
  refetchStatus: vi.fn(),
}));

vi.mock('@/hooks/useMpesa', () => ({
  useInitiateMpesaPayment: () => ({ data: [], isLoading: false, error: null, mutate: mpesa.mutate, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  usePaymentStatus: () => ({ data: [], isLoading: false, error: mpesa.statusError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: mpesa.refetchStatus })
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

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

import MpesaPayments from '@/pages/finance/MpesaPayments';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MpesaPayments', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<MpesaPayments />);
    expect(container).toBeTruthy();
  });

  it('surfaces a status outage after initiation instead of offering another charge', () => {
    mpesa.statusError = new Error('status unavailable');
    mpesa.refetchStatus.mockClear();
    mpesa.mutate.mockImplementationOnce((_variables, options) => {
      options?.onSuccess?.({ paymentId: 'pay-1' });
    });
    const view = wrap(<MpesaPayments />);
    fireEvent.change(view.getByPlaceholderText('Enter invoice ID...'), { target: { value: 'inv-1' } });
    fireEvent.change(view.getByPlaceholderText('+254 ...'), { target: { value: '+254700000000' } });
    fireEvent.change(view.getByPlaceholderText('1000'), { target: { value: '1000' } });
    fireEvent.click(view.getByText('Send M-Pesa Request'));

    expect(view.getByText('Payment status unavailable')).toBeTruthy();
    expect(view.queryByText('Send M-Pesa Request')).toBeNull();
    fireEvent.click(view.getByText('Retry status'));
    expect(mpesa.refetchStatus).toHaveBeenCalledTimes(1);
    mpesa.statusError = null;
  });
});
