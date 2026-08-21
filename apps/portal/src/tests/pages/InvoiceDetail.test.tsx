/**
 * Tests for InvoiceDetail page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  // The router supplies `id` (route `/invoice/:id`), not `invoiceId`.
  useParams: () => ({ id: 'inv-123' }),
  Link: (p: any) => <a {...p} />,
}));

let mockInvoice: any = null;
let mockLoading = false;
vi.mock('@/hooks/useFees', () => ({
  useInvoice: () => ({ data: mockInvoice, isLoading: mockLoading }),
  usePayments: () => ({ data: [] }),
}));

// R9-30: Download PDF must call the existing invoice-PDF API and trigger a download.
const mockGeneratePdf = vi.fn().mockResolvedValue('data:application/pdf;base64,AAA');
vi.mock('@/lib/api/financial/invoices', () => ({
  generateInvoicePDFViaEdge: (...a: unknown[]) => mockGeneratePdf(...a),
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mockToast }) }));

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
    // Mirror the real GET /finance/invoices/:id shape: amount_paid (not
    // paid_amount), students.first_name/last_name (not profiles.full_name),
    // and the invoiceItems relation (not invoice_items).
    mockInvoice = {
      id: 'inv-123',
      invoice_number: 'INV-2024-001',
      status: 'pending',
      total_amount: 50000,
      amount_paid: 20000,
      due_date: '2024-06-30',
      student_id: 'stu-1',
      students: {
        id: 'stu-1',
        first_name: 'Jane',
        last_name: 'Doe',
        admission_number: 'ADM001',
        guardian_name: 'John Doe',
        guardian_phone: '+254712345678',
      },
      terms: { name: 'Term 1' },
      invoiceItems: [
        { id: 'item1', description: 'Tuition Fee', amount: 50000 },
      ],
    };
    render(<InvoiceDetail />);
    expect(screen.getAllByText('INV-2024-001').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Invoice Details').length).toBeGreaterThan(0);
    // The corrected reads must surface real data, not blanks.
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    expect(screen.getByText('ADM001')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('+254712345678')).toBeInTheDocument();
    expect(screen.getByText('Term 1')).toBeInTheDocument();
    expect(screen.getByText('Tuition Fee')).toBeInTheDocument();
  });

  it('shows payment summary card', () => {
    mockInvoice = {
      id: 'inv-123',
      invoice_number: 'INV-2024-001',
      status: 'pending',
      total_amount: 50000,
      amount_paid: 20000,
      due_date: '2024-06-30',
      student_id: 'stu-1',
      students: { id: 'stu-1', first_name: 'Jane', last_name: 'Doe', admission_number: 'A1' },
      terms: { name: 'Term 1' },
      invoiceItems: [],
    };
    render(<InvoiceDetail />);
    expect(screen.getByText('Payment Summary')).toBeInTheDocument();
    expect(screen.getByText('Total Amount')).toBeInTheDocument();
    expect(screen.getByText('Amount Paid')).toBeInTheDocument();
    expect(screen.getByText('Balance Due')).toBeInTheDocument();
    // Amount Paid must read invoice.amount_paid (not the non-existent
    // paid_amount, which would always render KES 0 even with payments).
    expect(screen.getByText('KES 20,000')).toBeInTheDocument();
    // Balance Due = total_amount - amount_paid = 50000 - 20000.
    expect(screen.getByText('KES 30,000')).toBeInTheDocument();
  });

  it('wires Download PDF to generate + trigger a download (R9-30)', async () => {
    mockInvoice = {
      id: 'inv-123',
      invoice_number: 'INV-2024-001',
      status: 'pending',
      total_amount: 50000,
      amount_paid: 0,
      due_date: '2024-06-30',
      student_id: 'stu-1',
      students: { id: 'stu-1', first_name: 'Jane', last_name: 'Doe', admission_number: 'A1' },
      terms: { name: 'Term 1' },
      invoiceItems: [],
    };
    const clickSpy = vi.fn();
    const realCreate = document.createElement.bind(document);
    const createSpy = vi
      .spyOn(document, 'createElement')
      .mockImplementation((tag: string) => {
        const el = realCreate(tag);
        if (tag === 'a') el.click = clickSpy;
        return el;
      });

    render(<InvoiceDetail />);
    fireEvent.click(screen.getByText('Download PDF'));

    await waitFor(() => expect(mockGeneratePdf).toHaveBeenCalledWith('inv-123'));
    await waitFor(() => expect(clickSpy).toHaveBeenCalledTimes(1));
    createSpy.mockRestore();
  });

  it('shows Record Payment button for pending invoice', () => {
    mockInvoice = {
      id: 'inv-123',
      invoice_number: 'INV-2024-001',
      status: 'pending',
      total_amount: 50000,
      amount_paid: 0,
      due_date: '2024-06-30',
      student_id: 'stu-1',
      students: { id: 'stu-1', first_name: 'Jane', last_name: 'Doe', admission_number: 'A1' },
      terms: { name: 'Term 1' },
      invoiceItems: [],
    };
    render(<InvoiceDetail />);
    expect(screen.getByText('Record Payment')).toBeInTheDocument();
    expect(screen.getByText('M-Pesa Payment')).toBeInTheDocument();
  });
});
