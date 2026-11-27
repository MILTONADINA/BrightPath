/**
 * Tests for PaymentsReceipts page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock('@/hooks/useFinance', () => ({
  usePayments: () => ({ data: [], isLoading: false }),
}));

vi.mock('sonner', () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>,
}));

vi.mock('@/pages/finance/RecentReconciledTable', () => ({
  RecentReconciledTable: () => <div data-testid="recent-reconciled">Reconciled</div>,
}));

import PaymentsReceipts from '@/pages/finance/PaymentsReceipts';

describe('PaymentsReceipts page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crash', () => {
    render(<PaymentsReceipts />);
    expect(screen.getByText('Payments & Receipts')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<PaymentsReceipts />);
    expect(screen.getByText('Record payments and generate receipts')).toBeInTheDocument();
  });

  it('shows Record Payment button', () => {
    render(<PaymentsReceipts />);
    expect(screen.getAllByText('Record Payment').length).toBeGreaterThan(0);
  });

  it('shows Manual Payment card', () => {
    render(<PaymentsReceipts />);
    expect(screen.getByText('Manual Payment')).toBeInTheDocument();
    expect(screen.getByText('Record cash or bank payment')).toBeInTheDocument();
  });

  // FR-028 R6: the M-Pesa reconcile action is gone (provider reconciliation is
  // list C disabled, BP-PAYMENT-RECONCILE-001); the read-only M-Pesa card
  // remains. Restoring the reconcile control must fail this spec.
  it('shows the read-only M-Pesa Payments card', () => {
    render(<PaymentsReceipts />);
    expect(screen.getByText('M-Pesa Payments')).toBeInTheDocument();
    expect(screen.getByText('Pending and recently reconciled mobile money payments')).toBeInTheDocument();
  });

  it('offers a refresh instead of a Reconcile M-Pesa action', () => {
    render(<PaymentsReceipts />);
    expect(screen.getByText('Refresh M-Pesa payments')).toBeInTheDocument();
    expect(screen.queryByText('Reconcile M-Pesa')).toBeNull();
  });
});
