import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: unknown) => `$${Number(amount).toFixed(2)}`,
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/lib/api/bank-transfer', () => ({}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div data-testid="card-title">{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, rows }: any) => (
    <textarea value={value} onChange={onChange} placeholder={placeholder} rows={rows} data-testid="textarea" />
  ),
}));

import { BankTransferReviewCard } from '@/components/admin/BankTransferReviewCard';
import type { BankTransferRequest } from '@/lib/api/bank-transfer';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const sampleRequest: BankTransferRequest = {
  id: 'req1',
  reference_number: 'REF-001',
  amount: '5000.00',
  currency: 'KES',
  created_at: new Date().toISOString(),
  status: 'pending',
  invoice_number: 'INV-001',
  submitted_notes: 'payer note',
  destination_account: {
    bank_name: 'First National Bank',
    account_name: 'John Doe',
    account_number: '1234567890',
  },
};

describe('BankTransferReviewCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows reference number in title', () => {
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    expect(screen.getByTestId('card-title')).toHaveTextContent('REF-001');
  });

  it('shows bank name', () => {
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    expect(screen.getByText('First National Bank')).toBeInTheDocument();
  });

  it('shows account name', () => {
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    expect(screen.getByText('John Doe')).toBeInTheDocument();
  });

  it('shows formatted amount', () => {
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    expect(screen.getByText('$5000.00')).toBeInTheDocument();
  });

  it('renders Cancel button', () => {
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('renders Reject button', () => {
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    expect(screen.getByText('Reject')).toBeInTheDocument();
  });

  it('renders Approve & Activate button', () => {
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    expect(screen.getByText('Approve & Activate')).toBeInTheDocument();
  });

  it('calls onCancel when Cancel is clicked', () => {
    const onCancel = vi.fn();
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={onCancel}
        isVerifying={false}
      />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalled();
  });

  it('calls onVerify with reject action', () => {
    const onVerify = vi.fn();
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={onVerify}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    fireEvent.click(screen.getByText('Reject'));
    expect(onVerify).toHaveBeenCalledWith('req1', 'reject');
  });

  it('calls onVerify with verify action', () => {
    const onVerify = vi.fn();
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={onVerify}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    fireEvent.click(screen.getByText('Approve & Activate'));
    expect(onVerify).toHaveBeenCalledWith('req1', 'verify');
  });

  it('disables buttons when isVerifying', () => {
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={vi.fn()}
        isVerifying={true}
      />
    );
    expect(screen.getByText('Cancel')).toBeDisabled();
  });

  it('renders notes textarea', () => {
    wrap(
      <BankTransferReviewCard
        request={sampleRequest}
        verificationNotes="some notes"
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    expect(screen.getByTestId('textarea')).toHaveValue('some notes');
  });

  it('labels uncollected payer evidence instead of rendering invented values', () => {
    wrap(
      <BankTransferReviewCard
        request={{ ...sampleRequest, destination_account: null }}
        verificationNotes=""
        onNotesChange={vi.fn()}
        onVerify={vi.fn()}
        onCancel={vi.fn()}
        isVerifying={false}
      />
    );
    expect(screen.getAllByText('Not recorded')).toHaveLength(3);
    expect(screen.getByText(/source bank\/account and payment proof were not collected/i)).toBeInTheDocument();
  });
});
