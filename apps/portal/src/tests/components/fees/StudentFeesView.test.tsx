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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/fees/RecordPaymentDialog', () => ({
  RecordPaymentDialog: (props: any) => <div data-testid="RecordPaymentDialog">{props.children || 'RecordPaymentDialog'}</div>
}));

vi.mock('@/lib/api/students', () => ({
  fetchStudentIdByProfile: async () => ({ id: 'student-1' }),
  fetchStudentInvoices: async () => [{
    id: 'inv-1', invoice_number: 'INV-1', total_amount: 10000, paid_amount: 4000,
    currency: 'NGN', status: 'pending', due_date: '2026-09-01', invoice_items: [],
  }],
  fetchPaymentsForInvoices: async () => [{
    id: 'pay-1', amount: 4000, currency: 'NGN', payment_reference: 'REF-1',
    payment_method: 'cash', payment_date: '2026-08-01', status: 'completed',
  }],
}));

import { StudentFeesView } from '@/components/fees/StudentFeesView';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentFeesView', () => {
  it('shows a loading spinner first, then the student invoice without a profile-not-found alert', async () => {
    const freshQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={freshQc}><MemoryRouter><StudentFeesView /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByTestId('loadingspinner')).toBeInTheDocument();
    expect(await screen.findByText('Invoice #INV-1')).toBeInTheDocument();
    expect(screen.queryByTestId('loadingspinner')).toBeNull();
    expect(screen.queryByText('Student profile not found')).toBeNull();
    expect(screen.queryByText('No invoices found')).toBeNull();
  });

  it('uses invoice and payment row currencies for totals and details', async () => {
    wrap(<StudentFeesView />);
    const dueCard = (await screen.findByText('Total Due')).closest('[data-testid="card"]');
    const paidCard = screen.getByText('Total Paid').closest('[data-testid="card"]');
    expect(dueCard).toHaveTextContent('₦ 6,000');
    expect(paidCard).toHaveTextContent('₦ 4,000');

    const invoiceRow = screen.getByText('Invoice #INV-1').parentElement?.parentElement?.parentElement;
    expect(invoiceRow).toHaveTextContent('₦ 10,000');
    expect(invoiceRow).toHaveTextContent('₦ 6,000');
    const paymentRow = screen.getByText('REF-1').parentElement?.parentElement?.parentElement;
    expect(paymentRow).toHaveTextContent('₦ 4,000');
    expect(screen.queryByText(/KES 10,000/)).toBeNull();
  });
});
