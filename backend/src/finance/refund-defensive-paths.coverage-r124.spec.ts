import { BadRequestException } from '@nestjs/common';
import { creditInvoice, creditLockedInvoice } from './credit-invoice';
import {
  exactManualRefundCents,
  reverseRefundAcrossAllocations,
} from './refund-allocation-reversal.helper';
import {
  reverseInvoiceCreditForRefund,
  reverseLockedInvoiceCreditForRefund,
} from './refund-invoice-reversal.helper';
import { reverseOverpaymentRefund } from './refund-overpayment-reversal.helper';
import {
  appendOverpaymentDebit,
  readOverpaymentDebitLedger,
  type OverpaymentDebitCap,
} from './overpayment-credit-debit-ledger.helper';
import {
  lockRefundPayment,
  mintCreditNote,
  recordManualRefundOnPayment,
  readStripeDisputedAmount,
  readStripeRefundedAmount,
} from './refund-payment-state.helper';
import { creditRequired } from './required-invoice-credit.helper';

jest.mock('./credit-invoice', () => ({
  creditInvoice: jest.fn(),
  creditLockedInvoice: jest.fn(),
}));
jest.mock('./refund-invoice-reversal.helper', () => ({
  reverseInvoiceCreditForRefund: jest.fn(),
  reverseLockedInvoiceCreditForRefund: jest.fn(),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
}));

const reverseInvoice = jest.mocked(reverseInvoiceCreditForRefund);
const reverseLocked = jest.mocked(reverseLockedInvoiceCreditForRefund);
const credit = jest.mocked(creditInvoice);
const creditLocked = jest.mocked(creditLockedInvoice);

const TENANT = 'tenant-refund-coverage';
const INVOICE = '11111111-1111-4111-8111-111111111111';
const PAYMENT = '22222222-2222-4222-8222-222222222222';
const CREDIT_NOTE = '33333333-3333-4333-8333-333333333333';
const REFUND = '44444444-4444-4444-8444-444444444444';
const OTHER_REFUND = '55555555-5555-4555-8555-555555555555';

describe('refund defensive paths', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    reverseInvoice.mockResolvedValue(true);
    reverseLocked.mockResolvedValue(true);
  });

  describe('provider refund metadata readers', () => {
    it('defaults absent provider amounts and rejects every ambiguous shape', () => {
      expect(readStripeRefundedAmount(null)).toBe('0.00');
      expect(readStripeRefundedAmount({})).toBe('0.00');
      expect(readStripeDisputedAmount(undefined)).toBe('0.00');
      expect(readStripeDisputedAmount({})).toBe('0.00');

      expect(() => readStripeRefundedAmount([])).toThrow(
        'Stripe refund history is not canonical',
      );
      expect(() =>
        readStripeRefundedAmount({ refunded_amount: '-0.01' }),
      ).toThrow('Stripe refund history is not canonical');
      expect(() => readStripeDisputedAmount('0.00')).toThrow(
        'Stripe dispute history is not canonical',
      );
      expect(() =>
        readStripeDisputedAmount({ stripe_disputed_amount: '1.001' }),
      ).toThrow('Stripe dispute history is not canonical');
    });

    it('rejects a non-credit-note mint amount before creating an asset', async () => {
      const create = jest.fn();
      await expect(
        mintCreditNote(
          { credit_notes: { create } } as never,
          TENANT,
          {
            id: REFUND,
            student_id: 'student-1',
            refund_method: 'credit_note',
            currency: 'KES',
            reason: null,
          },
          '0.001',
          'actor-1',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(create).not.toHaveBeenCalled();
    });

    it('rejects a locked payment whose durable status is no longer refundable', async () => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ id: PAYMENT }]),
        payments: {
          findFirst: jest.fn().mockResolvedValue({
            id: PAYMENT,
            amount: '10.00',
            status: 'failed',
            invoice_id: INVOICE,
            payment_method: 'cash',
            metadata: null,
          }),
        },
      };

      await expect(
        lockRefundPayment(tx as never, TENANT, PAYMENT),
      ).rejects.toThrow("Cannot process a refund for payment status 'failed'");
    });

    it('rejects an aggregate that cannot be represented as exact minor units', async () => {
      const tx = {
        refunds: {
          aggregate: jest
            .fn()
            .mockResolvedValue({ _sum: { amount: 'not-money' } }),
        },
        payments: { updateMany: jest.fn() },
      };
      await expect(
        recordManualRefundOnPayment(tx as never, TENANT, {
          id: PAYMENT,
          amount: '100.00',
          status: 'completed',
          invoice_id: INVOICE,
          payment_method: 'cash',
          metadata: null,
        }),
      ).rejects.toThrow('Processed refund total is inconsistent');
      expect(tx.payments.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('required invoice credit', () => {
    it('returns the landed status and rejects a missing invoice claim', async () => {
      credit.mockResolvedValueOnce('partial').mockResolvedValueOnce(null);

      await expect(
        creditRequired({} as never, TENANT, INVOICE, '10.00'),
      ).resolves.toBe('partial');
      await expect(
        creditRequired({} as never, TENANT, INVOICE, '10.00'),
      ).rejects.toThrow('Invoice is terminal or unavailable');
      expect(creditLocked).not.toHaveBeenCalled();
    });
  });

  describe('durable overpayment debit ledger', () => {
    const cap: OverpaymentDebitCap = {
      invoiceId: INVOICE,
      invoiceCents: 10_000n,
      creditNoteId: CREDIT_NOTE,
      creditCents: 5_000n,
    };
    const entry = (overrides: Record<string, unknown> = {}) => ({
      kind: 'refund',
      source_id: REFUND,
      invoice_id: INVOICE,
      invoice_amount: '10.00',
      credit_note_id: CREDIT_NOTE,
      credit_note_amount: '5.00',
      ...overrides,
    });
    const metadata = (rows: unknown[]) => ({
      overpayment_debit_version: 'v1',
      overpayment_debits: rows,
    });

    it('rejects version, shape, identity, cap, and correction ambiguities', () => {
      expect(
        readOverpaymentDebitLedger(
          { overpayment_debit_version: 'v2', overpayment_debits: [] },
          cap,
        ),
      ).toBeNull();
      expect(readOverpaymentDebitLedger(metadata([{}]), cap)).toBeNull();
      expect(
        readOverpaymentDebitLedger(
          metadata([entry({ source_id: 'not-uuid' })]),
          cap,
        ),
      ).toBeNull();
      expect(
        readOverpaymentDebitLedger(
          metadata([entry({ invoice_amount: '100.01' })]),
          cap,
        ),
      ).toBeNull();
      expect(
        readOverpaymentDebitLedger(
          metadata([entry({ kind: 'correction' })]),
          cap,
        ),
      ).toBeNull();
    });

    it('does not append a duplicate source identity', () => {
      const prior = metadata([entry()]);
      expect(
        appendOverpaymentDebit(prior, cap, {
          kind: 'refund',
          sourceId: REFUND,
          invoiceCents: 1_000n,
          creditCents: 500n,
        }),
      ).toBeNull();
    });
  });

  describe('manual allocation metadata', () => {
    const strictState = (overrides: Record<string, unknown> = {}) => ({
      manual_refund_version: 'v1',
      manual_refund_representation: 'direct_v1',
      manual_refunded_amount: '1.00',
      manual_refund_allocations: [{ invoice_id: INVOICE, amount: '1.00' }],
      ...overrides,
    });

    it('rejects malformed strict-state variants without guessing prior shares', () => {
      expect(
        exactManualRefundCents(
          strictState({ manual_refunded_amount: 'not-money' }),
          10_000n,
        ),
      ).toBeNull();
      expect(
        exactManualRefundCents(
          strictState({ manual_refund_allocations: 'not-an-array' }),
          10_000n,
        ),
      ).toBeNull();
      expect(
        exactManualRefundCents(
          strictState({ manual_refund_allocations: [null] }),
          10_000n,
        ),
      ).toBeNull();
      expect(
        exactManualRefundCents(
          strictState({
            manual_refund_allocations: [
              { invoice_id: INVOICE, amount: '0.50' },
              { invoice_id: INVOICE, amount: '0.50' },
            ],
          }),
          10_000n,
        ),
      ).toBeNull();
      expect(
        exactManualRefundCents(
          strictState({ manual_refund_version: 'v2' }),
          10_000n,
        ),
      ).toBeNull();
      expect(
        exactManualRefundCents(
          strictState({ manual_refund_allocations: {} }),
          10_000n,
        ),
      ).toBeNull();
    });

    it('rejects malformed allocation rows and an aggregate above the storage cap', async () => {
      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          TENANT,
          { invoice_id: INVOICE, metadata: { invoice_allocations: [null] } },
          '1.00',
        ),
      ).resolves.toBe(false);
      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          TENANT,
          {
            invoice_id: INVOICE,
            metadata: {
              invoice_allocations: [
                { invoice_id: INVOICE, amount: '9999999999999.99' },
                {
                  invoice_id: '66666666-6666-4666-8666-666666666666',
                  amount: '0.01',
                },
              ],
            },
          },
          '1.00',
        ),
      ).resolves.toBe(false);
      expect(reverseInvoice).not.toHaveBeenCalled();
    });

    it('fails closed on unsigned or malformed Stripe reversal state', async () => {
      const unsigned = {
        invoice_id: INVOICE,
        amount: '100.00',
        payment_method: 'stripe',
        metadata: { refunded_amount: '0.00' },
      };
      await expect(
        reverseRefundAcrossAllocations({} as never, TENANT, unsigned, '1.00'),
      ).resolves.toBe(false);

      const malformed = {
        ...unsigned,
        metadata: {
          stripe_financial_version: 'v1',
          refunded_amount: 'not-money',
          stripe_disputed_amount: '0.00',
        },
      };
      await expect(
        reverseRefundAcrossAllocations({} as never, TENANT, malformed, '1.00'),
      ).resolves.toBe(false);
      expect(reverseInvoice).not.toHaveBeenCalled();
    });

    it.each([
      [
        'redundant metadata beside table rows',
        { amount: '100.00', metadata: { invoice_allocations: [] } },
        [{ tenant_id: TENANT, amount_text: '100.00' }],
      ],
      [
        'foreign-tenant table row',
        { amount: '100.00', metadata: {} },
        [{ tenant_id: 'foreign-tenant', amount_text: '100.00' }],
      ],
      [
        'malformed captured amount',
        { amount: 'not-money', metadata: {} },
        [{ tenant_id: TENANT, amount_text: '100.00' }],
      ],
      [
        'unsigned Stripe state',
        {
          amount: '100.00',
          payment_method: 'stripe',
          metadata: { refunded_amount: '0.00' },
        },
        [{ tenant_id: TENANT, amount_text: '100.00' }],
      ],
      [
        'allocation total inconsistent with capture',
        { amount: '100.00', metadata: {} },
        [{ tenant_id: TENANT, amount_text: '99.00' }],
      ],
    ])('rejects %s', async (_label, paymentOverrides, rawRows) => {
      const rows = rawRows.map((row) => ({
        id: '77777777-7777-4777-8777-777777777777',
        invoice_id: INVOICE,
        ...row,
      }));
      const payment = {
        id: PAYMENT,
        invoice_id: INVOICE,
        ...paymentOverrides,
      };
      await expect(
        reverseRefundAcrossAllocations(
          { $queryRaw: jest.fn().mockResolvedValue(rows) } as never,
          TENANT,
          payment,
          '10.00',
        ),
      ).resolves.toBe(false);
    });

    it('rejects a refund larger than the locked table allocation', async () => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValueOnce([
          {
            id: '77777777-7777-4777-8777-777777777777',
            tenant_id: TENANT,
            invoice_id: INVOICE,
            amount_text: '100.00',
          },
        ]),
      };
      await expect(
        reverseRefundAcrossAllocations(
          tx as never,
          TENANT,
          { id: PAYMENT, amount: '100.00', invoice_id: INVOICE, metadata: {} },
          '100.01',
        ),
      ).resolves.toBe(false);
      expect(reverseLocked).not.toHaveBeenCalled();
    });

    it('fails the allocation-row compare-and-swap without advancing metadata', async () => {
      const metadata = {};
      const tx = {
        $queryRaw: jest
          .fn()
          .mockResolvedValueOnce([
            {
              id: '77777777-7777-4777-8777-777777777777',
              tenant_id: TENANT,
              invoice_id: INVOICE,
              amount_text: '100.00',
            },
          ])
          .mockResolvedValueOnce([]),
      };
      const payment = {
        id: PAYMENT,
        amount: '100.00',
        invoice_id: INVOICE,
        metadata,
      };
      await expect(
        reverseRefundAcrossAllocations(tx as never, TENANT, payment, '40.00'),
      ).resolves.toBe(false);
      expect(reverseLocked).toHaveBeenCalledWith(tx, TENANT, INVOICE, '40.00');
      expect(payment.metadata).toBe(metadata);
    });

    it('rejects ambiguous scalar prior state, failed reversal, zero capture, and over-refund', async () => {
      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          TENANT,
          {
            invoice_id: INVOICE,
            amount: '100.00',
            metadata: strictState({ manual_refunded_amount: 'not-money' }),
          },
          '1.00',
        ),
      ).resolves.toBe(false);

      reverseInvoice.mockResolvedValueOnce(false);
      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          TENANT,
          { invoice_id: INVOICE, metadata: {} },
          '1.00',
        ),
      ).resolves.toBe(false);

      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          TENANT,
          { invoice_id: INVOICE, amount: '0.00', metadata: {} },
          '1.00',
        ),
      ).resolves.toBe(false);

      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          TENANT,
          {
            invoice_id: INVOICE,
            amount: '100.00',
            metadata: strictState({
              manual_refunded_amount: '90.00',
              manual_refund_allocations: [
                { invoice_id: INVOICE, amount: '90.00' },
              ],
            }),
          },
          '10.01',
        ),
      ).resolves.toBe(false);
    });
  });

  describe('overpayment reversal failure paths', () => {
    const overpayment = () => ({
      amount: '150.00',
      invoice_id: INVOICE,
      metadata: {
        invoice_allocations: [{ invoice_id: INVOICE, amount: '100.00' }],
        overpayment_allocation: {
          invoice_id: INVOICE,
          invoice_amount: '100.00',
          credit_note_id: CREDIT_NOTE,
          credit_note_amount: '50.00',
        },
      } as Record<string, unknown>,
    });

    it('rejects a correction ledger in the refund-only lifecycle', async () => {
      const payment = overpayment();
      Object.assign(payment.metadata, {
        overpayment_debit_version: 'v1',
        overpayment_debits: [
          {
            kind: 'correction',
            source_id: REFUND,
            invoice_id: INVOICE,
            invoice_amount: '100.00',
            credit_note_id: CREDIT_NOTE,
            credit_note_amount: '50.00',
          },
        ],
      });
      await expect(
        reverseOverpaymentRefund({} as never, TENANT, payment, '1.00', REFUND),
      ).resolves.toBe(false);
      expect(reverseInvoice).not.toHaveBeenCalled();
    });

    it('rejects an over-cap request after requiring a durable source identity', async () => {
      const payment = overpayment();
      await expect(
        reverseOverpaymentRefund(
          {} as never,
          TENANT,
          payment,
          '150.01',
          REFUND,
        ),
      ).resolves.toBe(false);
      expect(reverseInvoice).not.toHaveBeenCalled();
    });

    it('stops before metadata persistence when invoice reversal fails', async () => {
      reverseInvoice.mockResolvedValueOnce(false);
      const payment = overpayment();
      const original = payment.metadata;
      await expect(
        reverseOverpaymentRefund({} as never, TENANT, payment, '10.00', REFUND),
      ).resolves.toBe(false);
      expect(reverseInvoice).toHaveBeenCalled();
      expect(payment.metadata).toBe(original);
    });

    it('rejects a duplicate durable source instead of advancing exact state', async () => {
      const payment = overpayment();
      const tx = {
        credit_notes: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      };
      await expect(
        reverseOverpaymentRefund(tx as never, TENANT, payment, '75.00', REFUND),
      ).resolves.toBe(true);
      payment.metadata.manual_refunded_amount = '75.00';
      const priorState = payment.metadata.manual_overpayment_refund;

      await expect(
        reverseOverpaymentRefund(tx as never, TENANT, payment, '1.00', REFUND),
      ).resolves.toBe(false);
      expect(payment.metadata.manual_overpayment_refund).toBe(priorState);
      expect(reverseInvoice).toHaveBeenCalledTimes(2);
    });

    it('accepts a distinct source after a prior exact debit', async () => {
      const payment = overpayment();
      const tx = {
        credit_notes: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      };
      await expect(
        reverseOverpaymentRefund(tx as never, TENANT, payment, '75.00', REFUND),
      ).resolves.toBe(true);
      payment.metadata.manual_refunded_amount = '75.00';
      await expect(
        reverseOverpaymentRefund(
          tx as never,
          TENANT,
          payment,
          '75.00',
          OTHER_REFUND,
        ),
      ).resolves.toBe(true);
    });
  });
});
