vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));
/**
 * Tests for InvoiceDetail page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { formatCurrency } from '@/lib/utils';

const mockNavigate = vi.fn();
const paymentDialogProps = vi.hoisted(() => ({ record: null as any, mpesa: null as any, reminder: null as any }));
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
  RecordPaymentDialog: (props: any) => {
    paymentDialogProps.record = props;
    return null;
  },
}));

vi.mock('@/components/fees/MpesaPaymentDialog', () => ({
  MpesaPaymentDialog: (props: any) => {
    paymentDialogProps.mpesa = props;
    return null;
  },
}));

vi.mock('@/components/fees/VoidInvoiceDialog', () => ({
  VoidInvoiceDialog: () => null,
}));

vi.mock('@/components/fees/SendInvoiceReminder', () => ({
  SendInvoiceReminder: (props: any) => {
    paymentDialogProps.reminder = props;
    return <div data-testid="send-reminder" />;
  },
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
    paymentDialogProps.record = null;
    paymentDialogProps.mpesa = null;
    paymentDialogProps.reminder = null;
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
      balance: 30000,
      currency: 'KES',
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
      balance: 30000,
      currency: 'KES',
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
    expect(screen.getByText(formatCurrency(20000, 'KES'))).toBeInTheDocument();
    // Balance Due = total_amount - amount_paid = 50000 - 20000.
    expect(screen.getByText(formatCurrency(30000, 'KES'))).toBeInTheDocument();
  });

  it('REGRESSION: labels every invoice amount with the invoice row currency', () => {
    mockInvoice = {
      id: 'inv-ngn',
      invoice_number: 'INV-NG-001',
      status: 'pending',
      total_amount: '50000.00',
      amount_paid: '20000.00',
      balance: '30000.00',
      currency: 'NGN',
      due_date: '2024-06-30',
      student_id: 'stu-1',
      students: { id: 'stu-1', first_name: 'Ada', last_name: 'Okafor', admission_number: 'NG1' },
      terms: { name: 'Term 1' },
      invoiceItems: [{ id: 'item1', description: 'Tuition', amount: '50000.00' }],
    };

    render(<InvoiceDetail />);

    // INV-MONEY-001 + INV-VERIFY-011/013: all five sites used literal KES;
    // exercising NGN makes that tenant-visible mislabelling observable.
    expect(screen.getAllByText(formatCurrency(50000, 'NGN'))).toHaveLength(3);
    expect(screen.getByText(formatCurrency(20000, 'NGN'))).toBeInTheDocument();
    expect(screen.getByText(formatCurrency(30000, 'NGN'))).toBeInTheDocument();
    expect(screen.queryByText(/KES\s+(?:20|30|50),?000/)).not.toBeInTheDocument();
    // Prisma Decimal strings must be normalized at the dialog boundary; the
    // M-Pesa helper deliberately rejects a non-number default amount.
    expect(paymentDialogProps.mpesa.balance).toBe('30000.00');
    expect(paymentDialogProps.record.balance).toBe('30000.00');
    expect(paymentDialogProps.record.invoice.total_amount).toBe('50000.00');
    expect(paymentDialogProps.record.invoice.paid_amount).toBe('20000.00');
  });

  it('wires Download PDF to generate + trigger a download (R9-30)', async () => {
    mockInvoice = {
      id: 'inv-123',
      invoice_number: 'INV-2024-001',
      status: 'pending',
      total_amount: 50000,
      amount_paid: 0,
      balance: 50000,
      currency: 'KES',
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

  /**
   * INV-TRUTH-002 (R121): `GET /finance/invoices/:id` resolves to
   * `InvoicesQueryService.findOne`, a raw `findUnique` that never applies the
   * backend's `withRecomputedBalance` — only the `/financial` twin does. The
   * `invoices.balance` column has no DEFAULT and no generated expression, so
   * every row that has not crossed an application write carries NULL; the
   * unapplied backfill migration measured exactly that on the live database
   * ("all 10 rows in public.invoices had balance IS NULL", 6 of them pending
   * and owing money). Reading that column and coalescing to 0 rendered a
   * GENUINE ZERO: Send Reminder was gated away, and both payment dialogs were
   * handed balance 0, which prefills 0 and rejects every entry ("cannot exceed
   * balance of KES 0") — so the bursar could not record a payment at all,
   * while Balance Due two cards away printed the correct 30,000.
   */
  it('REGRESSION: derives the outstanding balance when the stored column is NULL', () => {
    mockInvoice = {
      id: 'inv-123',
      invoice_number: 'INV-2024-001',
      status: 'pending',
      total_amount: '50000.00',
      amount_paid: '20000.00',
      // Exactly what the live rows hold today.
      balance: null,
      currency: 'KES',
      due_date: '2024-06-30',
      student_id: 'stu-1',
      students: { id: 'stu-1', first_name: 'Jane', last_name: 'Doe', admission_number: 'A1' },
      terms: { name: 'Term 1' },
      invoiceItems: [],
    };

    render(<InvoiceDetail />);

    // The one figure this screen already computed correctly.
    expect(screen.getByText(formatCurrency(30000, 'KES'))).toBeInTheDocument();
    // ...must be the same figure every action on the screen works from.
    expect(paymentDialogProps.record.balance).toBe('30000.00');
    expect(paymentDialogProps.mpesa.balance).toBe('30000.00');
    expect(screen.getByTestId('send-reminder')).toBeInTheDocument();
    expect(paymentDialogProps.reminder.balance).toBe('30000.00');
  });

  it('fails closed — an unreadable amount is never rendered as a zero balance', () => {
    mockInvoice = {
      id: 'inv-123',
      invoice_number: 'INV-2024-001',
      status: 'pending',
      // The charge itself is unreadable on the wire.
      total_amount: null,
      amount_paid: null,
      balance: null,
      currency: 'KES',
      due_date: '2024-06-30',
      student_id: 'stu-1',
      students: { id: 'stu-1', first_name: 'Jane', last_name: 'Doe', admission_number: 'A1' },
      terms: { name: 'Term 1' },
      invoiceItems: [],
    };

    render(<InvoiceDetail />);

    // Total, the items total and Balance Due all report the fault instead of
    // printing a settled figure.
    expect(screen.getAllByText('Amount unavailable').length).toBe(3);
    // No payment may be taken against an amount nobody can read, and no dialog
    // may be handed a fabricated 0 cap.
    expect(screen.queryByText('Record Payment')).not.toBeInTheDocument();
    expect(screen.queryByText('M-Pesa Payment')).not.toBeInTheDocument();
    expect(screen.queryByTestId('send-reminder')).not.toBeInTheDocument();
    expect(paymentDialogProps.record).toBeNull();
    expect(paymentDialogProps.mpesa).toBeNull();
  });

  it('shows Record Payment button for pending invoice', () => {
    mockInvoice = {
      id: 'inv-123',
      invoice_number: 'INV-2024-001',
      status: 'pending',
      total_amount: 50000,
      amount_paid: 0,
      balance: 50000,
      currency: 'KES',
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
