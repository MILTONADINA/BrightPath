/**
 * FR-021 (BP-PAYMENT-ACCESSIBLE-UX-001): the shared status component shows
 * "reconciliation pending" for timeouts and indeterminate states, never
 * "Settled" before a ledger settlement, an overdue label only for an
 * approved backend due-policy consequence, and no hardship scoring anywhere.
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PaymentStatusIndicator } from './PaymentStatusIndicator';

describe('FR-021 PaymentStatusIndicator', () => {
  it('reads reconciliation pending, with icon and text, for an indeterminate intent', () => {
    render(<PaymentStatusIndicator serverState="indeterminate" />);
    const status = screen.getByRole('status', { name: 'Payment status: Reconciliation pending' });
    expect(status).toHaveTextContent('We are checking this payment. This can take a few minutes. Do not pay again.');
    expect(status.querySelector('svg')).not.toBeNull();
  });

  it('reads reconciliation pending on timeout even if a stale state said settled', () => {
    render(<PaymentStatusIndicator serverState="settled" ledgerSettlementId="L1" transport="timeout" />);
    expect(screen.getByText('Reconciliation pending')).toBeInTheDocument();
    expect(screen.queryByText('Settled')).toBeNull();
  });

  it('never says settled without a ledger settlement fact', () => {
    const { rerender } = render(<PaymentStatusIndicator serverState="settled" ledgerSettlementId={null} />);
    expect(screen.queryByText('Settled')).toBeNull();
    rerender(<PaymentStatusIndicator serverState="settled" ledgerSettlementId="L1" />);
    expect(screen.getByText('Settled')).toBeInTheDocument();
  });

  it('shows no overdue label without an approved due-policy consequence', () => {
    render(<PaymentStatusIndicator serverState="reserved" duePolicyConsequence={null} />);
    expect(screen.queryByText(/due date/i)).toBeNull();
    expect(screen.queryByText(/overdue/i)).toBeNull();
  });

  it('rejects an unapproved or malformed consequence', () => {
    const bad = { due_policy_version_id: '', approved: true, kind: 'overdue_label' } as const;
    render(<PaymentStatusIndicator serverState="reserved" duePolicyConsequence={bad} />);
    expect(screen.queryByText(/due date/i)).toBeNull();
  });

  it('shows the neutral overdue label only for an approved consequence', () => {
    render(
      <PaymentStatusIndicator
        serverState="reserved"
        duePolicyConsequence={{ due_policy_version_id: 'dp-1', approved: true, kind: 'overdue_label' }}
      />,
    );
    expect(screen.getByText("Past the due date under the school's approved fee policy")).toBeInTheDocument();
    expect(screen.queryByText(/penal|block|restrict|denied/i)).toBeNull();
  });

  it('has no action button, so it can never offer a new or retried charge', () => {
    render(<PaymentStatusIndicator serverState="failed" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('contains no hardship or risk scoring field in any collection source', () => {
    const sources = import.meta.glob(['./*.ts', './*.tsx', '!./*.test.ts', '!./*.test.tsx'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    expect(Object.keys(sources).length).toBeGreaterThan(0);
    for (const [file, text] of Object.entries(sources)) {
      expect({ file, scoring: /hardship|risk_score|credit_score|payment_score/i.test(text) }).toEqual({
        file,
        scoring: false,
      });
    }
  });
});
