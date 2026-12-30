/**
 * US-19.10 (BP-FINANCE-DUE-POLICY-001, BP-PAYMENT-ACCESSIBLE-UX-001; operator
 * side only, payer surfaces are outside this profile): crossing a due date
 * with no approved due policy shows no overdue label or restriction, exact
 * fees always show their currency, and a timeout says reconciliation pending.
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PaymentStatusIndicator } from './PaymentStatusIndicator';
import { derivePaymentDisplay } from './provider-status';
import { formatCollectionMoney, moneyAccessibleName } from './collection-money';
import { MoneyText } from './CollectionStates';

describe('US-19.10 overdue policy and payment status', () => {
  it('crossing a school-local due date without a due policy yields no overdue label', () => {
    // The portal has no clock-driven rule: only a backend consequence can add a label.
    for (const state of ['reserved', 'indeterminate', 'failed', 'settled'] as const) {
      const d = derivePaymentDisplay({ serverState: state, ledgerSettlementId: 'L1' });
      expect(d.overdueLabel).toBeNull();
    }
  });

  it('a disputed or indeterminate value shows pending, never a restriction', () => {
    render(<PaymentStatusIndicator serverState="indeterminate" />);
    expect(screen.getByText('Reconciliation pending')).toBeInTheDocument();
    expect(screen.queryByText(/restrict|block|suspend|denied|penalt/i)).toBeNull();
  });

  it('a timeout says reconciliation pending and tells the reader not to pay again', () => {
    render(<PaymentStatusIndicator serverState="reserved" transport="timeout" />);
    expect(screen.getByText('Reconciliation pending')).toBeInTheDocument();
    expect(screen.getByText(/Do not pay again/)).toBeInTheDocument();
  });

  it('shows exact amounts with their own currency and reads them for screen readers', () => {
    render(<MoneyText money={{ amount: '2000.50', currency: 'ZAR' }} />);
    expect(screen.getByLabelText('2000.50 Z A R')).toHaveTextContent(/^ZAR 2.000.50$/);
    expect(formatCollectionMoney({ amount: '0.1', currency: 'TND' })).toMatch(/^TND 0.1$/);
  });

  it('never invents a currency or an amount', () => {
    expect(formatCollectionMoney({ amount: '12', currency: '' })).toBe('Amount unavailable');
    expect(formatCollectionMoney({ amount: 'abc', currency: 'KES' })).toBe('Amount unavailable');
    expect(formatCollectionMoney(null)).toBe('Amount unavailable');
    expect(moneyAccessibleName(undefined)).toBe('Amount unavailable');
  });

  it('keeps more digits than a float can hold', () => {
    expect(formatCollectionMoney({ amount: '123456789012345678.99', currency: 'NGN' }, 'en')).toBe(
      'NGN 123,456,789,012,345,678.99',
    );
  });
});
