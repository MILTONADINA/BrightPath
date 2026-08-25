import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => true }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('date-fns', () => ({
  format: () => 'Jan 01, 2024',
}));

vi.mock('@/lib/api/financial', () => ({
  verifyReceipt: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, rows }: any) => (
    <textarea value={value} onChange={onChange} placeholder={placeholder} rows={rows} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div role="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/Cancel', () => ({ default: () => <span data-testid="cancel-icon" /> }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <span data-testid="check-icon" /> }));
vi.mock('@mui/icons-material/Description', () => ({ default: () => <span data-testid="desc-icon" /> }));
vi.mock('@mui/icons-material/Warning', () => ({ default: () => <span data-testid="warn-icon" /> }));

import { ReceiptVerificationDialog } from '@/components/fees/ReceiptVerificationDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const mockReceipt = {
  id: 'r1',
  receipt_number: 'RCP-001',
  receipt_type: 'bank_transfer',
  amount: '5000.00',
  currency: 'GHS',
  payer_name: 'John Doe',
  payer_phone: '+254700000001',
  transaction_date: '2024-01-15T10:00:00Z',
  verification_status: 'pending',
  created_at: '2024-01-15T10:00:00Z',
};

describe('ReceiptVerificationDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing when receipt is null', () => {
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={null} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('renders without crashing when receipt is provided', () => {
    const { container } = wrap(
      <ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={mockReceipt} />
    );
    expect(container).toBeTruthy();
  });

  it('shows Verify Payment Receipt title', () => {
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={mockReceipt} />);
    expect(screen.getByText('Verify Payment Receipt')).toBeInTheDocument();
  });

  it('shows receipt number', () => {
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={mockReceipt} />);
    expect(screen.getByText('Receipt #RCP-001')).toBeInTheDocument();
  });

  it('shows payer name', () => {
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={mockReceipt} />);
    expect(screen.getByText('John Doe')).toBeInTheDocument();
  });

  it('shows the amount in the receipt row currency', () => {
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={mockReceipt} />);
    expect(screen.getByText('GH₵ 5,000')).toBeInTheDocument();
    expect(screen.queryByText(/KSh|KES/)).not.toBeInTheDocument();
  });

  it('shows verification notes textarea', () => {
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={mockReceipt} />);
    expect(screen.getByPlaceholderText(/Add verification notes/i)).toBeInTheDocument();
  });

  it('shows Reject button', () => {
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={mockReceipt} />);
    expect(screen.getByText('Reject')).toBeInTheDocument();
  });

  it('shows Flag for Review button', () => {
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={mockReceipt} />);
    expect(screen.getByText('Flag for Review')).toBeInTheDocument();
  });

  it('shows Verify & Approve button', () => {
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={mockReceipt} />);
    expect(screen.getByText('Verify & Approve')).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={mockReceipt} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('calls onOpenChange when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={onOpenChange} receipt={mockReceipt} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows phone number when provided', () => {
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={mockReceipt} />);
    expect(screen.getByText('+254700000001')).toBeInTheDocument();
  });

  it('shows bank name when provided', () => {
    const receipt = { ...mockReceipt, bank_name: 'Equity Bank' };
    wrap(<ReceiptVerificationDialog open={true} onOpenChange={vi.fn()} receipt={receipt} />);
    expect(screen.getByText('Equity Bank')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    wrap(<ReceiptVerificationDialog open={false} onOpenChange={vi.fn()} receipt={mockReceipt} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });
});
