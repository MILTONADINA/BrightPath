import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

const childProps = vi.hoisted(() => ({ summary: null as any }));
vi.mock('@/components/fees/FeeSummaryCards', () => ({
  FeeSummaryCards: (props: any) => {
    childProps.summary = props.summary;
    return <div data-testid="FeeSummaryCards">FeeSummaryCards</div>;
  }
}));

vi.mock('@/components/fees/FeeInvoicesTable', () => ({
  FeeInvoicesTable: (props: any) => <div data-testid="FeeInvoicesTable">{props.children || 'FeeInvoicesTable'}</div>,
  FeeRecentPaymentsTable: (props: any) => <div data-testid="FeeRecentPaymentsTable">{props.children || 'FeeRecentPaymentsTable'}</div>
}));

vi.mock('@/lib/api/financial', () => ({
  searchStudentsForFees: vi.fn(async () => [{
    id: 'student-1', admission_number: 'A1', profiles: { full_name: 'A Student' },
  }]),
  fetchStudentFeeInvoices: vi.fn(async () => [
    { id: 'i1', total_amount: '100.00', paid_amount: '20.00', currency: 'NGN', status: 'pending' },
    { id: 'i2', total_amount: '50.00', paid_amount: '10.00', currency: 'USD', status: 'pending' },
  ]),
  fetchPaymentsByInvoiceIds: vi.fn(async () => []),
}));

import { StudentFeeSearch } from '@/components/fees/StudentFeeSearch';
import { searchStudentsForFees, fetchStudentFeeInvoices } from '@/lib/api/financial';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentFeeSearch', () => {
  it('enables Search at two characters, searches the typed term and loads the first student\'s invoices', async () => {
    wrap(<StudentFeeSearch />);
    const search = screen.getByText('Search').closest('button') as HTMLButtonElement;
    const input = screen.getByPlaceholderText(/Enter student name/i);
    fireEvent.change(input, { target: { value: 'O' } });
    expect(search.disabled).toBe(true);
    fireEvent.change(input, { target: { value: 'Obi' } });
    expect(search.disabled).toBe(false);
    fireEvent.click(search);

    expect(await screen.findByText('A Student')).toBeTruthy();
    expect(screen.getByText(/Admission No: A1/)).toBeTruthy();
    expect(vi.mocked(searchStudentsForFees)).toHaveBeenCalledWith('Obi');
    await waitFor(() => expect(vi.mocked(fetchStudentFeeInvoices)).toHaveBeenCalledWith('student-1'));
  });

  it('fails closed instead of forwarding a cross-currency aggregate', async () => {
    wrap(<StudentFeeSearch />);
    fireEvent.change(screen.getByPlaceholderText(/Enter student name/i), { target: { value: 'Ada' } });
    fireEvent.click(screen.getByText('Search'));
    await waitFor(() => expect(childProps.summary).not.toBeNull());
    expect(childProps.summary.currencyResolution).toEqual({ kind: 'mixed' });
    expect(childProps.summary.totalInvoiced).toBe('0.00');
    expect(childProps.summary.totalPaid).toBe('0.00');
    expect(childProps.summary.totalBalance).toBe('0.00');
  });
});
