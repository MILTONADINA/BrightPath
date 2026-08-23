import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'owner' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
import { toast as sonnerToast } from 'sonner';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));
import { supabase } from '@/integrations/supabase/client';

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="card-content" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="card-header" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="card-title" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="card-description" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...p }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...p}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...p }: any) => <span data-testid="badge" {...p}>{children}</span>,
}));

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return { ...actual };
});

import { ReceiptGenerator } from '@/components/owner/billing/ReceiptGenerator';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const mockPayment: any = {
  id: 'pay1',
  payment_reference: 'REF-001',
  amount: 15000,
  currency: 'GHS',
  method: 'bank_transfer',
  paid_at: '2024-01-15T00:00:00Z',
  created_at: '2024-01-15T00:00:00Z',
  transaction_ref: 'TXN123',
};

const mockInvoice: any = {
  id: 'inv1',
  invoice_number: 'INV-2024-001',
  billing_period_start: '2024-01-01T00:00:00Z',
  billing_period_end: '2024-01-31T00:00:00Z',
  total_amount: 15000,
  paid_amount: 15000,
  status: 'paid',
};

describe('ReceiptGenerator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (window.open as unknown) = vi.fn(() => ({
      document: { write: vi.fn(), close: vi.fn() },
    }));
  });

  it('renders without crashing', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Payment Receipt title', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText('Payment Receipt')).toBeTruthy();
  });

  it('shows receipt number from payment reference', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText(/REF-001/)).toBeTruthy();
  });

  it('shows Paid badge', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText('Paid')).toBeTruthy();
  });

  it('shows amount paid', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText('GH₵ 15,000')).toBeTruthy();
  });

  it('shows transaction reference', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText('TXN123')).toBeTruthy();
  });

  it('shows Invoice Details section', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText('Invoice Details')).toBeTruthy();
  });

  it('shows invoice number in detail section', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText('INV-2024-001')).toBeTruthy();
  });

  it('shows Download PDF button', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText('Download PDF')).toBeTruthy();
  });

  it('shows Email button', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText('Email')).toBeTruthy();
  });

  it('shows Print button', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText('Print')).toBeTruthy();
  });

  it('shows footer note about official receipt', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText(/official receipt/i)).toBeTruthy();
  });

  it('invokes generate-receipt-pdf edge function on Download PDF click', async () => {
    vi.mocked(supabase.functions.invoke).mockResolvedValue({
      data: { receipt_html: '<html>receipt</html>' },
      error: null,
    } as any);
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    const downloadBtn = screen.getByText('Download PDF').closest('button')!;
    fireEvent.click(downloadBtn);
    await waitFor(() =>
      expect(supabase.functions.invoke).toHaveBeenCalledWith('generate-receipt-pdf', {
        body: { payment_id: 'pay1' },
      })
    );
    await waitFor(() =>
      expect(sonnerToast.success).toHaveBeenCalledWith('Receipt PDF generated successfully')
    );
  });

  it('toasts error and does NOT claim success when generate-receipt-pdf fails', async () => {
    vi.mocked(supabase.functions.invoke).mockResolvedValue({
      data: null,
      error: { message: 'boom' },
    } as any);
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    const downloadBtn = screen.getByText('Download PDF').closest('button')!;
    fireEvent.click(downloadBtn);
    await waitFor(() => expect(sonnerToast.error).toHaveBeenCalledWith('Failed to generate receipt'));
    expect(sonnerToast.success).not.toHaveBeenCalled();
  });

  it('does not emit a fake success toast for the gated Email button', async () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    const emailBtn = screen.getByText('Email').closest('button')!;
    expect(emailBtn.disabled).toBe(true);
    fireEvent.click(emailBtn);
    await new Promise((r) => setTimeout(r, 0));
    expect(sonnerToast.success).not.toHaveBeenCalledWith('Receipt sent via email');
  });

  it('shows payment method', () => {
    render(wrap(<ReceiptGenerator payment={mockPayment} invoice={mockInvoice} />));
    expect(screen.getByText('bank_transfer')).toBeTruthy();
  });
});
