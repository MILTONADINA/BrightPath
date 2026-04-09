/**
 * Tests for PaymentsReceipts page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock('@/hooks/useFinance', () => ({
  usePayments: () => ({ data: [], isLoading: false }),
  useReconcilePayment: () => ({ mutateAsync: vi.fn(), isPending: false }),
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

  it('shows M-Pesa Reconciliation card', () => {
    render(<PaymentsReceipts />);
    expect(screen.getByText('M-Pesa Reconciliation')).toBeInTheDocument();
    expect(screen.getByText('Match mobile money transactions')).toBeInTheDocument();
  });

  it('shows Reconcile M-Pesa button', () => {
    render(<PaymentsReceipts />);
    expect(screen.getByText('Reconcile M-Pesa')).toBeInTheDocument();
  });
});
