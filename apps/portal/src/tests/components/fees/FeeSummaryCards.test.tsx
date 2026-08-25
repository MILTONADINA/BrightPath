import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/AttachMoney', () => ({ default: () => <span data-testid="attach-money-icon" /> }));
vi.mock('@mui/icons-material/Description', () => ({ default: () => <span data-testid="description-icon" /> }));
vi.mock('@mui/icons-material/Error', () => ({ default: () => <span data-testid="error-icon" /> }));

import { FeeSummaryCards } from '@/components/fees/FeeSummaryCards';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const defaultSummary = {
  totalInvoiced: '50000.00',
  totalPaid: '30000.00',
  totalBalance: '20000.00',
  invoiceCount: 5,
  paidCount: 3,
  pendingCount: 2,
  currencyResolution: { kind: 'single' as const, currency: 'NGN' },
};

describe('FeeSummaryCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(container).toBeTruthy();
  });

  it('shows Total Invoiced label', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('Total Invoiced')).toBeInTheDocument();
  });

  it('shows Total Paid label', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('Total Paid')).toBeInTheDocument();
  });

  it('shows Balance Due label', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('Balance Due')).toBeInTheDocument();
  });

  it('shows Payment Rate label', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('Payment Rate')).toBeInTheDocument();
  });

  it('shows total invoiced amount', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('₦ 50,000')).toBeInTheDocument();
  });

  it('shows total paid amount', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('₦ 30,000')).toBeInTheDocument();
  });

  it('shows total balance amount', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('₦ 20,000')).toBeInTheDocument();
  });

  it('shows invoice count', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('5 invoice(s)')).toBeInTheDocument();
  });

  it('shows paid count', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('3 paid')).toBeInTheDocument();
  });

  it('shows pending count', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('2 pending')).toBeInTheDocument();
  });

  it('calculates payment rate correctly (60%)', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('60%')).toBeInTheDocument();
  });

  it('shows 0% when totalInvoiced is 0', () => {
    const zeroSummary = { ...defaultSummary, totalInvoiced: '0.00', totalPaid: '0.00' };
    wrap(<FeeSummaryCards summary={zeroSummary} />);
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('renders 4 cards', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getAllByTestId('card')).toHaveLength(4);
  });

  it('shows Completion rate text', () => {
    wrap(<FeeSummaryCards summary={defaultSummary} />);
    expect(screen.getByText('Completion rate')).toBeInTheDocument();
  });

  it('handles 100% payment rate', () => {
    const fullPaidSummary = { ...defaultSummary, totalPaid: '50000.00' };
    wrap(<FeeSummaryCards summary={fullPaidSummary} />);
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('does not present a cross-currency sum or percentage', () => {
    const mixed = { ...defaultSummary, currencyResolution: { kind: 'mixed' as const } };
    wrap(<FeeSummaryCards summary={mixed} />);
    expect(screen.getAllByText('Mixed currencies')).toHaveLength(3);
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
