import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: (props: any) => <div data-testid="loadingspinner" {...props} />,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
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
  receiptNumbers: {},
  onReceiptChange: vi.fn(),
  onReconcile: vi.fn(),
  isReconciling: false,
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

  // PRESERVATION (F0174): a genuinely reconcilable `pending` row keeps its
  // receipt input and its enabled Reconcile button.
  it('offers a working Reconcile control for a pending payment', () => {
    const { getByTestId, getByText, queryByText } = render(
      <UnmatchedPaymentsPanel
        {...baseProps}
        receiptNumbers={{ 'pay-pending': 'RCT-PENDING-1' }}
        payments={[{ id: 'pay-pending', status: 'pending', amount: '500.00' }]}
      />,
    );
    expect(getByText('Reconcile')).toBeTruthy();
    expect((getByTestId('button') as HTMLButtonElement).disabled).toBe(false);
    expect(getByTestId('input')).toBeTruthy();
    expect(queryByText('Not yet reconcilable')).toBeNull();
  });

  // REGRESSION (F0174): the canonical POST /finance/payments/:id/reconcile
  // accepts ONLY `pending`. Pre-fix a `processing` row rendered an enabled
  // Reconcile button whose generic-PATCH transport would promote an in-flight
  // STK push straight to `completed`.
  it('does not offer a Reconcile control for a processing payment the server would reject', () => {
    const { queryByText, queryByTestId, getByText } = render(
      <UnmatchedPaymentsPanel
        {...baseProps}
        receiptNumbers={{ 'pay-processing': 'RCT-PROCESSING-1' }}
        payments={[{ id: 'pay-processing', status: 'processing', amount: '700.00' }]}
      />,
    );
    // The row is still visible (visibility is not the defect)...
    expect(getByText('processing')).toBeTruthy();
    // ...but there is no Reconcile control and no receipt input to submit.
    expect(queryByText('Reconcile')).toBeNull();
    expect(queryByTestId('input')).toBeNull();
    expect(getByText('Not yet reconcilable')).toBeTruthy();
  });

  // REGRESSION (F0174): fail closed when the server sent no status at all.
  it('fails closed and offers no Reconcile control when status is missing', () => {
    const { queryByText, getByText } = render(
      <UnmatchedPaymentsPanel {...baseProps} payments={[{ id: 'pay-nostatus', amount: '900.00' }]} />,
    );
    expect(queryByText('Reconcile')).toBeNull();
    expect(getByText('Not yet reconcilable')).toBeTruthy();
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
