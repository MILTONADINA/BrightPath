/**
 * Tests for InvoiceDetail page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ invoiceId: 'inv-123' }),
  Link: (p: any) => <a {...p} />,
}));

let mockInvoice: any = null;
let mockLoading = false;
vi.mock('@/hooks/useFees', () => ({
  useInvoice: () => ({ data: mockInvoice, isLoading: mockLoading }),
  usePayments: () => ({ data: [] }),
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>,
}));

vi.mock('@/components/fees/RecordPaymentDialog', () => ({
  RecordPaymentDialog: () => null,
}));

vi.mock('@/components/fees/MpesaPaymentDialog', () => ({
  MpesaPaymentDialog: () => null,
}));

vi.mock('@/components/fees/VoidInvoiceDialog', () => ({
  VoidInvoiceDialog: () => null,
}));

vi.mock('@/components/fees/SendInvoiceReminder', () => ({
  SendInvoiceReminder: () => null,
}));

vi.mock('@/components/fees/PaymentHistoryCard', () => ({
  PaymentHistoryCard: () => <div data-testid="payment-history">Payment History</div>,
}));

vi.mock('@/pages/invoiceStatusUtils', () => ({
  getInvoiceStatusColor: () => 'default',
}));

import InvoiceDetail from '@/pages/InvoiceDetail';

describe('InvoiceDetail page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInvoice = null;
    mockLoading = false;
  });

  it('shows loading when loading', () => {
    mockLoading = true;
    render(<InvoiceDetail />);
    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('shows not found when invoice is null', () => {
    mockInvoice = null;
    mockLoading = false;
    render(<InvoiceDetail />);
    expect(screen.getByText('Invoice not found')).toBeInTheDocument();
  });

  it('renders invoice details when data loaded', () => {
    mockInvoice = {
      id: 'inv-123',
      invoice_number: 'INV-2024-001',
      status: 'pending',
      total_amount: 50000,
      paid_amount: 20000,
      due_date: '2024-06-30',
      student_id: 'stu-1',
      students: {
        profiles: { full_name: 'Jane Doe' },
        admission_number: 'ADM001',
        guardian_name: 'John Doe',
        guardian_phone: '+254712345678',
      },
      terms: { name: 'Term 1' },
      invoice_items: [
        { id: 'item1', description: 'Tuition Fee', amount: 50000 },
      ],
    };
    render(<InvoiceDetail />);
    expect(screen.getAllByText('INV-2024-001').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Invoice Details').length).toBeGreaterThan(0);
  });

  it('shows payment summary card', () => {
    mockInvoice = {
      id: 'inv-123',
      invoice_number: 'INV-2024-001',
      status: 'pending',
      total_amount: 50000,
      paid_amount: 20000,
      due_date: '2024-06-30',
      student_id: 'stu-1',
      students: { profiles: { full_name: 'Jane' }, admission_number: 'A1' },
      terms: { name: 'Term 1' },
      invoice_items: [],
    };
    render(<InvoiceDetail />);
    expect(screen.getByText('Payment Summary')).toBeInTheDocument();
    expect(screen.getByText('Total Amount')).toBeInTheDocument();
    expect(screen.getByText('Amount Paid')).toBeInTheDocument();
    expect(screen.getByText('Balance Due')).toBeInTheDocument();
  });

  it('shows Record Payment button for pending invoice', () => {
    mockInvoice = {
      id: 'inv-123',
      invoice_number: 'INV-2024-001',
      status: 'pending',
      total_amount: 50000,
      paid_amount: 0,
      due_date: '2024-06-30',
      student_id: 'stu-1',
      students: { profiles: { full_name: 'Jane' }, admission_number: 'A1' },
      terms: { name: 'Term 1' },
      invoice_items: [],
    };
    render(<InvoiceDetail />);
    expect(screen.getByText('Record Payment')).toBeInTheDocument();
    expect(screen.getByText('M-Pesa Payment')).toBeInTheDocument();
  });
});
