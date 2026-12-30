import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  assertInvoicePayable,
  assertNoOverCollection,
} from './payments-invoice-guards';

describe('payments-invoice-guards (R44 — overpayment TOCTOU)', () => {
  describe('assertInvoicePayable', () => {
    function tx(invoice: unknown) {
      return {
        invoices: { findFirst: jest.fn().mockResolvedValue(invoice) },
      } as never;
    }

    it('404s when the invoice is missing/deleted in the tenant', async () => {
      await expect(
        assertInvoicePayable(tx(null), 't1', 'inv1', 's1', 100),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('400s when the payment student does not match the invoice student', async () => {
      await expect(
        assertInvoicePayable(
          tx({ student_id: 'other', total_amount: 100, amount_paid: 0 }),
          't1',
          'inv1',
          's1',
          100,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('400s when the amount exceeds the outstanding balance', async () => {
      await expect(
        assertInvoicePayable(
          tx({ student_id: 's1', total_amount: 100, amount_paid: 40 }),
          't1',
          'inv1',
          's1',
          80,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it.each(['cancelled', 'void', 'refunded'])(
      '400s when the invoice is terminal (%s)',
      async (status) => {
        await expect(
          assertInvoicePayable(
            tx({
              student_id: 's1',
              total_amount: 100,
              amount_paid: 0,
              status,
            }),
            't1',
            'inv1',
            's1',
            50,
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('passes when student matches and amount is within outstanding', async () => {
      await expect(
        assertInvoicePayable(
          tx({
            student_id: 's1',
            total_amount: 100,
            amount_paid: 40,
            currency: 'KES',
          }),
          't1',
          'inv1',
          's1',
          60,
        ),
      ).resolves.toBe('KES');
    });

    it('FR-009: refuses an invoice with no recorded currency instead of returning KES', async () => {
      await expect(
        assertInvoicePayable(
          tx({
            student_id: 's1',
            total_amount: 100,
            amount_paid: 40,
            currency: null,
          }),
          't1',
          'inv1',
          's1',
          60,
        ),
      ).rejects.toMatchObject({
        code: 'FINANCE.CURRENCY.UNRESOLVED',
        status: 422,
      });
    });
  });

  describe('assertNoOverCollection', () => {
    function tx(post: unknown) {
      return {
        invoices: { findFirst: jest.fn().mockResolvedValue(post) },
      } as never;
    }

    it('throws when the post-increment paid exceeds a positive total (concurrent double-pay)', async () => {
      // Two concurrent payments both credited an amount_paid=0 invoice → 1600 on
      // a 1000 invoice. The backstop rolls the losing tx back.
      await expect(
        assertNoOverCollection(
          tx({ amount_paid: 1600, total_amount: 1000 }),
          't1',
          'inv1',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws when the post-increment paid exceeds total by exactly one cent', async () => {
      await expect(
        assertNoOverCollection(
          tx({ amount_paid: '100.01', total_amount: '100.00' }),
          't1',
          'inv1',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('passes when paid is within total', async () => {
      await expect(
        assertNoOverCollection(
          tx({ amount_paid: 800, total_amount: 1000 }),
          't1',
          'inv1',
        ),
      ).resolves.toBeUndefined();
    });

    it('does not fire for a zero/negative-total invoice (prepayment/credit)', async () => {
      await expect(
        assertNoOverCollection(
          tx({ amount_paid: 50, total_amount: 0 }),
          't1',
          'inv1',
        ),
      ).resolves.toBeUndefined();
    });
  });
});
