import { Prisma } from '@prisma/client';
import {
  alreadyReconciledResult,
  manualReviewResult,
  noCandidateResult,
  overpaymentResult,
} from './reconciliation-results.helper';

describe('reconciliation result builders', () => {
  it('describes a persisted overpayment credit exactly', () => {
    expect(
      overpaymentResult({
        paymentId: 'payment-1',
        invoiceId: 'invoice-1',
        currency: 'NGN',
        remainingAmount: new Prisma.Decimal('9007199254740993.27'),
        creditNoteId: 'credit-1',
      }),
    ).toEqual({
      payment_id: 'payment-1',
      matched_invoices: ['invoice-1'],
      status: 'overpayment',
      confidence: 80,
      notes:
        'Overpayment of NGN 9007199254740993.27. Credit note credit-1 created automatically.',
    });
  });

  it('keeps the manual-credit explanation when no student owns the surplus', () => {
    expect(
      overpaymentResult({
        paymentId: 'payment-2',
        invoiceId: 'invoice-2',
        currency: 'KES',
        remainingAmount: '10.00',
        creditNoteId: null,
      }).notes,
    ).toBe(
      'Overpayment of KES 10.00. No student linked — manual credit note required.',
    );
  });

  it('keeps both fail-closed result contracts stable', () => {
    expect(alreadyReconciledResult('payment-3')).toMatchObject({
      payment_id: 'payment-3',
      matched_invoices: [],
      status: 'flagged',
      confidence: 0,
    });
    expect(manualReviewResult('payment-4')).toEqual({
      payment_id: 'payment-4',
      matched_invoices: [],
      status: 'flagged',
      confidence: 0,
      notes: 'Requires manual review - ambiguous match',
    });
    expect(noCandidateResult('payment-5')).toEqual({
      payment_id: 'payment-5',
      matched_invoices: [],
      status: 'no_match',
      confidence: 0,
      notes: 'No matching invoices found for this student',
    });
  });
});
