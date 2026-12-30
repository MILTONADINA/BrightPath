import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const feeState = vi.hoisted(() => ({
  invoices: [] as Array<Record<string, unknown>>,
  summaryProps: null as Record<string, unknown> | null,
  invoiceArgs: [] as Array<{ student_id?: string }>,
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: () => ({ data: [{ id: 'child-1', admission_number: 'A-1', profiles: { full_name: 'Ayo Student' } }], isLoading: false, error: null })
}));

vi.mock('@/hooks/usePdf', () => ({
  useGenerateReceiptPDF: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

// ParentFees reads useInvoices from @/hooks/useFees (9e773e70b8); the hook
// returns the standard query result, so the rows live under `data`.
vi.mock('@/hooks/useFees', () => ({
  useInvoices: (args: { student_id?: string }) => {
    feeState.invoiceArgs.push(args);
    return { data: feeState.invoices, isLoading: false, error: null };
  }
}));

vi.mock('@/hooks/useFeatureConfigurationPrompt', () => ({
  useFeatureConfigurationPrompt: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: vi.fn()
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: vi.fn((amount: number, currency: string) => `${currency} ${amount}`)
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/fees/PaymentHistoryTimeline', () => ({
  PaymentHistoryTimeline: ({ children, ...props }: any) => <div data-testid="paymenthistorytimeline" {...props}>{children}</div>
}));

vi.mock('@/pages/parent/FeesSummaryStats', () => ({
  FeesSummaryStats: (props: any) => {
    feeState.summaryProps = props;
    return <div data-testid="FeesSummaryStats">FeesSummaryStats</div>;
  }
}));

vi.mock('@/pages/parent/FeesPaymentDialogs', () => ({
  FeesPaymentDialogs: (props: any) => <div data-testid="FeesPaymentDialogs">{props.children || 'FeesPaymentDialogs'}</div>
}));

import ParentFees from '@/pages/parent/ParentFees';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  feeState.invoices = [];
  feeState.summaryProps = null;
  feeState.invoiceArgs = [];
});

describe('ParentFees', () => {
  it('auto-selects the first child, reads that child\'s invoices and shows the no-invoices message', async () => {
    wrap(<ParentFees />);
    await waitFor(() =>
      expect(feeState.invoiceArgs[feeState.invoiceArgs.length - 1]).toEqual({ student_id: 'child-1' }),
    );
    expect(feeState.invoiceArgs[0]).toEqual({ student_id: undefined });
    expect(screen.getByText('No invoices found for this child')).toBeInTheDocument();
  });

  it('uses each invoice currency and reports mixed aggregates without reading profile.currency', async () => {
    feeState.invoices = [
      { id: 'usd-1', invoice_number: 'USD-1', total_amount: 100, paid_amount: 20, currency: 'USD', status: 'partial', due_date: '2026-09-01', student_id: 'child-1' },
      { id: 'ngn-1', invoice_number: 'NGN-1', total_amount: 200, paid_amount: 50, currency: 'NGN', status: 'partial', due_date: '2026-09-01', student_id: 'child-1' },
    ];
    wrap(<ParentFees />);

    await waitFor(() => expect(screen.getByText('USD 100.00')).toBeInTheDocument());
    expect(screen.getByText('NGN 200.00')).toBeInTheDocument();
    expect(feeState.summaryProps?.currencyResolution).toEqual({ kind: 'mixed' });
  });
});
