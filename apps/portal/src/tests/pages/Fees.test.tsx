/**
 * Tests for Fees page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-trigger-${value}`}>{children}</button>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
}));

let mockStats: Record<string, number | string | null> | undefined = undefined;
let mockStatsError: Error | null = null;
const mockStatsRefetch = vi.fn();
vi.mock('@/hooks/useFees', () => ({
  useFeeStats: () => ({ data: mockStats, error: mockStatsError, refetch: mockStatsRefetch }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div><span>{title}</span><button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/components/fees/FeeProfilesTab', () => ({
  FeeProfilesTab: () => <div data-testid="fee-profiles-tab">FeeProfilesTab</div>,
}));

vi.mock('@/components/fees/InvoicesTab', () => ({
  InvoicesTab: () => <div data-testid="invoices-tab">InvoicesTab</div>,
}));

vi.mock('@/components/fees/PaymentsTab', () => ({
  PaymentsTab: () => <div data-testid="payments-tab">PaymentsTab</div>,
}));

vi.mock('@/components/fees/StudentFeesView', () => ({
  StudentFeesView: () => <div data-testid="student-fees-view">StudentFeesView</div>,
}));

vi.mock('@/components/fees/StudentFeeSearch', () => ({
  StudentFeeSearch: () => <div data-testid="student-fee-search">StudentFeeSearch</div>,
}));

vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import Fees from '@/pages/Fees';

describe('Fees page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStats = undefined;
    mockStatsError = null;
  });

  it('renders the page heading', () => {
    render(<Fees />);
    expect(screen.getByText('Fee Management')).toBeInTheDocument();
  });

  it('renders the page description', () => {
    render(<Fees />);
    expect(screen.getByText(/Manage fee profiles, invoices, and payments/i)).toBeInTheDocument();
  });

  it('does not invent a denomination before stats name one', () => {
    render(<Fees />);
    expect(screen.getAllByText('Currency unavailable')).toHaveLength(3);
  });

  it('shows formatted stats when data is available', () => {
    mockStats = {
      currency: 'NGN',
      totalInvoiced: 150000,
      totalCollected: 120000,
      totalOutstanding: 30000,
      invoiceCount: 45,
      paidInvoices: 30,
      pendingInvoices: 15,
    };
    render(<Fees />);
    expect(screen.getByText('₦ 150,000')).toBeInTheDocument();
    expect(screen.getByText('₦ 120,000')).toBeInTheDocument();
    expect(screen.getByText('₦ 30,000')).toBeInTheDocument();
    expect(screen.getByText('45')).toBeInTheDocument();
    expect(screen.getByText(/30 paid, 15 pending/)).toBeInTheDocument();
  });

  it('renders a retryable error instead of zero financial facts when stats fail', () => {
    mockStatsError = new Error('ledger unavailable');

    render(<Fees />);

    expect(screen.getByText('Failed to load fee statistics')).toBeInTheDocument();
    expect(screen.queryByText('Total Invoiced')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mockStatsRefetch).toHaveBeenCalledTimes(1);
  });

  it('renders stat card labels', () => {
    render(<Fees />);
    expect(screen.getByText('Total Invoiced')).toBeInTheDocument();
    expect(screen.getByText('Total Collected')).toBeInTheDocument();
    // "Pending" appears both as a stat label and in the paid/pending count text
    expect(screen.getAllByText(/Pending/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Invoices/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders all tab triggers', () => {
    render(<Fees />);
    expect(screen.getByTestId('tab-trigger-search')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-invoices')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-payments')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-fee-profiles')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-my-fees')).toBeInTheDocument();
  });

  it('renders child tab components', () => {
    render(<Fees />);
    expect(screen.getByTestId('student-fee-search')).toBeInTheDocument();
    expect(screen.getByTestId('invoices-tab')).toBeInTheDocument();
    expect(screen.getByTestId('payments-tab')).toBeInTheDocument();
    expect(screen.getByTestId('fee-profiles-tab')).toBeInTheDocument();
    expect(screen.getByTestId('student-fees-view')).toBeInTheDocument();
  });

  it('renders tabs container', () => {
    render(<Fees />);
    expect(screen.getByTestId('tabs')).toBeInTheDocument();
    expect(screen.getByTestId('tabs-list')).toBeInTheDocument();
  });
});
