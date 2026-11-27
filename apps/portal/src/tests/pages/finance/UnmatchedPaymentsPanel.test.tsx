import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: (props: any) => <div data-testid="loadingspinner" {...props} />,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table {...props}>{children}</table>,
  TableBody: ({ children, ...props }: any) => <tbody {...props}>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children, ...props }: any) => <thead {...props}>{children}</thead>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (value: unknown, currency: string) =>
    `${currency}:${String(value).replace(/\.00$/, '')}`,
}));

import { UnmatchedPaymentsPanel } from '@/pages/finance/UnmatchedPaymentsPanel';

const baseProps = {
  isLoading: false,
  isError: false,
  onRetry: vi.fn(),
};

describe('UnmatchedPaymentsPanel', () => {
  it('builds the student name from first_name/last_name (not profiles.full_name)', () => {
    const { getByText } = render(
      <UnmatchedPaymentsPanel
        {...baseProps}
        payments={[
          {
            id: 'pay-1',
            status: 'pending',
            amount: '5000.00',
            students: { first_name: 'Amina', last_name: 'Okoro', admission_number: 'ADM-42' },
            invoices: { invoice_number: 'INV-9' },
          },
        ]}
      />,
    );
    expect(getByText('Amina Okoro')).toBeTruthy();
    expect(getByText('ADM-42')).toBeTruthy();
  });

  it('falls back to N/A when no student name fields are present', () => {
    const { getAllByText } = render(
      <UnmatchedPaymentsPanel {...baseProps} payments={[{ id: 'pay-2', status: 'pending', amount: '100.00' }]} />,
    );
    expect(getAllByText('N/A').length).toBeGreaterThan(0);
  });

  it('labels each amount with its row currency and surfaces an omitted unit', () => {
    const { getByText, queryByText } = render(
      <UnmatchedPaymentsPanel
        {...baseProps}
        payments={[
          { id: 'pay-usd', status: 'pending', amount: '5000.00', currency: 'USD' },
          { id: 'pay-unknown', status: 'pending', amount: '7000.00', currency: null },
        ]}
      />,
    );
    expect(getByText('USD:5000')).toBeTruthy();
    expect(getByText('Currency unavailable')).toBeTruthy();
    expect(queryByText(/KES/)).toBeNull();
  });

  // FR-028 R6: POST /finance/payments/:id/reconcile is DISABLE-SPEC (provider
  // reconciliation is list C disabled, BP-PAYMENT-RECONCILE-001) and a manual
  // settlement cannot impersonate an M-Pesa receipt (FR-021). The pending row
  // stays VISIBLE but offers no write: no receipt input, no Reconcile control
  // and no Action column. Restoring any of them must fail this spec.
  it('keeps a pending payment visible but offers no receipt input or Reconcile control', () => {
    const { getByText, queryByText, queryByTestId, queryAllByTestId } = render(
      <UnmatchedPaymentsPanel
        {...baseProps}
        payments={[{ id: 'pay-pending', status: 'pending', amount: '500.00' }]}
      />,
    );
    expect(getByText('Currency unavailable')).toBeTruthy();
    expect(getByText('pending')).toBeTruthy();
    expect(queryByTestId('input')).toBeNull();
    expect(queryByText('Reconcile')).toBeNull();
    expect(queryByText('Action')).toBeNull();
    // The only buttons a read-only panel may render are error-state controls.
    expect(queryAllByTestId('button')).toHaveLength(0);
  });

  it('offers the same read-only row for a non-pending status and for a missing status', () => {
    const processing = render(
      <UnmatchedPaymentsPanel
        {...baseProps}
        payments={[{ id: 'pay-processing', status: 'processing', amount: '700.00' }]}
      />,
    );
    expect(processing.getByText('processing')).toBeTruthy();
    expect(processing.queryByTestId('input')).toBeNull();
    expect(processing.queryByText('Reconcile')).toBeNull();
    processing.unmount();

    const missing = render(
      <UnmatchedPaymentsPanel {...baseProps} payments={[{ id: 'pay-nostatus', amount: '900.00' }]} />,
    );
    expect(missing.getAllByText('N/A').length).toBeGreaterThan(0);
    expect(missing.queryByTestId('input')).toBeNull();
    expect(missing.queryByText('Reconcile')).toBeNull();
  });

  it('shows the M-Pesa receipt the server already holds, read-only', () => {
    const { getByText } = render(
      <UnmatchedPaymentsPanel
        {...baseProps}
        payments={[{ id: 'pay-ref', status: 'pending', amount: '100.00', payment_reference: 'RCT-4242' }]}
      />,
    );
    expect(getByText('RCT-4242')).toBeTruthy();
  });

  it('states that no receipt has arrived instead of prompting for one', () => {
    const { getByText } = render(
      <UnmatchedPaymentsPanel
        {...baseProps}
        payments={[{ id: 'pay-noref', status: 'pending', amount: '100.00', payment_reference: null }]}
      />,
    );
    expect(getByText('Awaiting M-Pesa confirmation')).toBeTruthy();
    expect(getByText('pending')).toBeTruthy();
  });

  // PRESERVATION: a genuinely empty list still renders the empty state, and an
  // error still renders the distinct error state — they must never collapse.
  it('renders the empty state for a genuinely empty list and the error state on failure', () => {
    const empty = render(<UnmatchedPaymentsPanel {...baseProps} payments={[]} />);
    expect(empty.getByText('All M-Pesa payments are reconciled')).toBeTruthy();
    expect(empty.queryByText('Not yet reconcilable')).toBeNull();
    empty.unmount();

    const failed = render(<UnmatchedPaymentsPanel {...baseProps} isError payments={undefined} />);
    expect(failed.queryByText('All M-Pesa payments are reconciled')).toBeNull();
    expect(failed.getByText('Retry')).toBeTruthy();
  });
});
