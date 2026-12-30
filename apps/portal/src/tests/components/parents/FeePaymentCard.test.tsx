import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

const fetchStudentInvoices = vi.fn();
const fetchStudentInvoicePdf = vi.fn();
vi.mock('@/lib/api/parent', () => ({
  fetchStudentInvoices: (...a: unknown[]) => fetchStudentInvoices(...a),
  fetchStudentInvoicePdf: (...a: unknown[]) => fetchStudentInvoicePdf(...a),
}));

const downloadFile = vi.fn();
vi.mock('@/lib/utils/download', () => ({
  downloadFile: (...a: unknown[]) => downloadFile(...a),
}));

const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a) } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/fees/MpesaPaymentDialog', () => ({
  MpesaPaymentDialog: ({ children, ...props }: any) => <div data-testid="mpesapaymentdialog" {...props}>{children}</div>
}));

import { FeePaymentCard } from '@/components/parents/FeePaymentCard';

const invoice = {
  id: 'inv-1',
  invoice_number: 'INV-001',
  total_amount: 1000,
  paid_amount: 0,
  balance: 1000,
  status: 'pending',
  due_date: '2026-07-01',
};

const makeWrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (ui: React.ReactElement) => render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('FeePaymentCard', () => {
  beforeEach(() => {
    fetchStudentInvoices.mockReset().mockResolvedValue([invoice]);
    fetchStudentInvoicePdf.mockReset();
    downloadFile.mockReset();
    toastError.mockReset();
  });

  it('shows loading, fetches the student\'s invoices by id, then lists the pending invoice with payment enabled', async () => {
    makeWrap()(<FeePaymentCard studentId="id1" />);
    expect(screen.getByText('Loading fee details...')).toBeInTheDocument();
    expect(await screen.findByText('INV-001')).toBeInTheDocument();
    expect(fetchStudentInvoices).toHaveBeenCalledExactlyOnceWith('id1');
    expect(screen.getByText('pending')).toBeInTheDocument();
    expect(screen.getByText('Make Payment').closest('button')).toBeEnabled();
    expect(screen.queryByText('No invoices found')).toBeNull();
  });

  it('shows No invoices found and disables Make Payment for a student with no invoices', async () => {
    fetchStudentInvoices.mockResolvedValue([]);
    makeWrap()(<FeePaymentCard studentId="id2" />);
    expect(await screen.findByText('No invoices found')).toBeInTheDocument();
    expect(screen.getByText('Make Payment').closest('button')).toBeDisabled();
  });

  it('Download button fetches the invoice PDF for the student and triggers a download', async () => {
    fetchStudentInvoicePdf.mockResolvedValue('data:application/pdf;base64,AAAA');
    makeWrap()(<FeePaymentCard studentId="stu-1" />);

    const btn = await screen.findByText('Download');
    fireEvent.click(btn);

    await waitFor(() =>
      expect(fetchStudentInvoicePdf).toHaveBeenCalledWith('stu-1', 'inv-1')
    );
    await waitFor(() =>
      expect(downloadFile).toHaveBeenCalledWith(
        'data:application/pdf;base64,AAAA',
        'invoice-INV-001.pdf'
      )
    );
    expect(toastError).not.toHaveBeenCalled();
  });

  it('shows an error toast and does not download when no PDF url is returned', async () => {
    fetchStudentInvoicePdf.mockResolvedValue(null);
    makeWrap()(<FeePaymentCard studentId="stu-1" />);

    fireEvent.click(await screen.findByText('Download'));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(downloadFile).not.toHaveBeenCalled();
  });
});
