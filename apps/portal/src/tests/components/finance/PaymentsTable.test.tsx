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

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('date-fns', () => ({ format: () => '2024-01-01', formatDistanceToNow: () => '1 day ago', parseISO: (s: any) => new Date(s || '2024-01-01'), isValid: () => true, differenceInDays: () => 0, addDays: (d: any) => d, subDays: (d: any) => d, startOfMonth: (d: any) => d, endOfMonth: (d: any) => d, eachDayOfInterval: () => [], isWithinInterval: () => false, isSameDay: () => false, isBefore: () => false, isAfter: () => false, startOfWeek: (d: any) => d, endOfWeek: (d: any) => d, getDay: () => 0, getMonth: () => 0, getYear: () => 2024 }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const paymentTableState = vi.hoisted(() => ({
  hasNextPage: false,
  fetchNextPage: vi.fn(),
}));

vi.mock('@/hooks/useFees', () => ({
  usePayments: () => ({
    data: [], isLoading: false, error: null, isError: false, refetch: vi.fn(),
    hasNextPage: paymentTableState.hasNextPage,
    fetchNextPage: paymentTableState.fetchNextPage,
    isFetchingNextPage: false,
  }),
  useGenerateReceiptPDF: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/useMobile', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true, isError: false, status: 'success', total: 0, count: 0, items: [], results: [], records: [], page: 1, pages: 1, hasNextPage: false });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/lib/constants/finance', () => ({
  PAYMENT_METHODS: vi.fn()
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/finance/PaymentCard', () => ({
  PaymentCard: (props: any) => <div data-testid="PaymentCard">{props.children || 'PaymentCard'}</div>
}));

vi.mock('@/components/finance/PaymentDetailsDialog', () => ({
  PaymentDetailsDialog: (props: any) => <div data-testid="PaymentDetailsDialog">{props.children || 'PaymentDetailsDialog'}</div>
}));

import PaymentsTable from '@/components/finance/PaymentsTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentsTable', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<PaymentsTable searchQuery={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('offers and follows the server continuation for older payments', () => {
    paymentTableState.hasNextPage = true;
    paymentTableState.fetchNextPage.mockClear();
    const view = wrap(<PaymentsTable searchQuery="" />);
    fireEvent.click(view.getByText('Load older payments'));
    expect(paymentTableState.fetchNextPage).toHaveBeenCalledTimes(1);
    paymentTableState.hasNextPage = false;
  });
});
