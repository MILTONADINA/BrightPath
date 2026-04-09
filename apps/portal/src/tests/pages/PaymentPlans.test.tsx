/**
 * Tests for PaymentPlans page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/hooks/usePaymentPlans', () => ({
  usePaymentPlans: () => ({
    plans: [
      {
        id: 'plan-001',
        status: 'active',
        frequency: 'monthly',
        num_installments: 10,
        installments_paid: 4,
        total_amount: '100000',
        installment_amount: '10000',
        start_date: '2024-01-01',
      },
      {
        id: 'plan-002',
        status: 'completed',
        frequency: 'quarterly',
        num_installments: 4,
        installments_paid: 4,
        total_amount: '40000',
        installment_amount: '10000',
        start_date: '2024-01-15',
      },
    ],
    isLoading: false,
  }),
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (v: number) => `KES ${v.toLocaleString()}`,
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ title }: any) => <div data-testid="empty-state">{title}</div>,
}));

import PaymentPlans from '@/pages/PaymentPlans';

describe('PaymentPlans page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crash', () => {
    render(<PaymentPlans />);
    expect(screen.getByText('Payment Plans')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<PaymentPlans />);
    expect(screen.getByText('Manage student installment payment schedules')).toBeInTheDocument();
  });

  it('shows summary cards', () => {
    render(<PaymentPlans />);
    expect(screen.getByText('Active Plans')).toBeInTheDocument();
    expect(screen.getByText('Completed Plans')).toBeInTheDocument();
    expect(screen.getAllByText('Total Amount').length).toBeGreaterThan(0);
  });

  it('shows active plan count', () => {
    render(<PaymentPlans />);
    // 1 active plan, 1 completed - multiple "1"s on page so use getAllByText
    expect(screen.getAllByText('1').length).toBeGreaterThan(0);
  });

  it('shows All Payment Plans heading', () => {
    render(<PaymentPlans />);
    expect(screen.getByText('All Payment Plans')).toBeInTheDocument();
  });

  it('shows plan cards with details', () => {
    render(<PaymentPlans />);
    expect(screen.getByText(/Payment Plan #plan-001/)).toBeInTheDocument();
    expect(screen.getByText(/Payment Plan #plan-002/)).toBeInTheDocument();
  });

  it('shows Record Payment button for active plans', () => {
    render(<PaymentPlans />);
    expect(screen.getByText('Record Payment')).toBeInTheDocument();
  });
});
