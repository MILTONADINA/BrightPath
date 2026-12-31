/**
 * BP-PAYMENT-ALLOCATE-001 (FR-022) and BP-PAYMENT-REVERSAL-001 (FR-028): a
 * recorded settlement now has a reachable portal path to the allocation
 * screen and to the reversal screen. Before this, no screen linked to
 * /finance/collection/settlements/:settlementId and no screen reversed a
 * payment at all.
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SettlementResult } from '@/pages/finance/adjustments/components/SettlementReview';
import type { SettlementRecord } from '@/lib/api/financial/finance-adjustments/types';
import { SettlementNextSteps } from './SettlementNextSteps';
import { allocationPath, reversalPath } from './settlement-paths';

const ID = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';

describe('settlement next steps', () => {
  it('BP-PAYMENT-ALLOCATE-001 row FR-022: the recorded-settlement result links to the allocation screen for that settlement', () => {
    const money = { amount: '1500.50', amount_minor: '150050', currency: 'KES', exponent: 2 };
    const record: SettlementRecord = {
      id: ID,
      kind: 'cash',
      reference_namespace: 'cash_receipt',
      reference: 'RCPT-1',
      captured_on: '2026-11-01',
      money,
      unallocated: money,
      payer_ref: 'p1',
      payer_text: null,
      student_id: 's1',
      proposed_obligation_id: null,
      intent_id: 'i1',
      created_at: '2026-11-01T08:00:00Z',
      replayed: false,
    };
    render(
      <MemoryRouter>
        <SettlementResult record={record} learner="Ada Learner" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Apply this payment to fees' })).toHaveAttribute(
      'href',
      `/finance/collection/settlements/${ID}`,
    );
    expect(screen.getByRole('link', { name: 'Reverse this payment' })).toHaveAttribute(
      'href',
      `/finance/collection/reversals?settlement=${ID}`,
    );
  });

  it('BP-PAYMENT-REVERSAL-001 row FR-028: the allocation screen variant offers only the reversal link', () => {
    render(
      <MemoryRouter>
        <SettlementNextSteps settlementId={ID} allocate={false} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('link', { name: 'Apply this payment to fees' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reverse this payment' })).toHaveAttribute('href', reversalPath(ID));
    expect(allocationPath('a/b')).toBe('/finance/collection/settlements/a%2Fb');
  });
});
