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
            amount: 5000,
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
      <UnmatchedPaymentsPanel {...baseProps} payments={[{ id: 'pay-2', status: 'pending', amount: 100 }]} />,
    );
    expect(getAllByText('N/A').length).toBeGreaterThan(0);
  });
});
