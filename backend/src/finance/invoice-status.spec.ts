import { BadRequestException } from '@nestjs/common';
import {
  INVOICE_STATUSES,
  OUTSTANDING_INVOICE_STATUSES,
  normalizeInvoiceStatus,
  invoiceStatusForPaid,
  assertGenericInvoiceTransition,
} from './invoice-status';

describe('invoice-status', () => {
  describe('normalizeInvoiceStatus', () => {
    it('passes canonical values through (lower-cased, trimmed)', () => {
      expect(normalizeInvoiceStatus('paid')).toBe('paid');
      expect(normalizeInvoiceStatus('  PAID ')).toBe('paid');
      for (const s of INVOICE_STATUSES) {
        expect(normalizeInvoiceStatus(s)).toBe(s);
      }
    });

    it('maps legacy synonyms to canonical', () => {
      expect(normalizeInvoiceStatus('issued')).toBe('pending');
      expect(normalizeInvoiceStatus('sent')).toBe('pending');
      expect(normalizeInvoiceStatus('unpaid')).toBe('pending');
      expect(normalizeInvoiceStatus('partially_paid')).toBe('partial');
      expect(normalizeInvoiceStatus('partially-paid')).toBe('partial');
      expect(normalizeInvoiceStatus('completed')).toBe('paid');
      expect(normalizeInvoiceStatus('settled')).toBe('paid');
      expect(normalizeInvoiceStatus('void')).toBe('cancelled');
      expect(normalizeInvoiceStatus('canceled')).toBe('cancelled');
      expect(normalizeInvoiceStatus('refund')).toBe('refunded');
    });

    it('leaves an unknown value unchanged (lower-cased) rather than corrupting it', () => {
      expect(normalizeInvoiceStatus('weird_state')).toBe('weird_state');
      expect(normalizeInvoiceStatus('')).toBe('');
      expect(normalizeInvoiceStatus(null)).toBe('');
      expect(normalizeInvoiceStatus(undefined)).toBe('');
    });
  });

  describe('OUTSTANDING_INVOICE_STATUSES', () => {
    it('is the unpaid-but-real set (excludes draft/paid/cancelled/refunded)', () => {
      expect(OUTSTANDING_INVOICE_STATUSES).toEqual([
        'pending',
        'partial',
        'overdue',
      ]);
      expect(OUTSTANDING_INVOICE_STATUSES).not.toContain('draft');
      expect(OUTSTANDING_INVOICE_STATUSES).not.toContain('paid');
    });
  });

  describe('invoiceStatusForPaid', () => {
    it('returns pending when nothing is paid', () => {
      expect(invoiceStatusForPaid(0, 100)).toBe('pending');
      expect(invoiceStatusForPaid(-5, 100)).toBe('pending');
    });
    it('returns partial when some (but not all) is paid', () => {
      expect(invoiceStatusForPaid(40, 100)).toBe('partial');
      expect(invoiceStatusForPaid(99.98, 100)).toBe('partial');
      expect(invoiceStatusForPaid(10.1, 10.11)).toBe('partial');
    });
    it('returns paid when fully covered, overpaid, or rounded to full cents', () => {
      expect(invoiceStatusForPaid(100, 100)).toBe('paid');
      expect(invoiceStatusForPaid(150, 100)).toBe('paid'); // overpaid
      expect(invoiceStatusForPaid(99.995, 100)).toBe('paid'); // epsilon
    });
    it('treats a zero-balance invoice as paid (nothing owed)', () => {
      expect(invoiceStatusForPaid(0, 0)).toBe('paid');
    });
    it('tolerates null/NaN inputs', () => {
      expect(invoiceStatusForPaid(NaN as unknown as number, 100)).toBe(
        'pending',
      );
      expect(invoiceStatusForPaid(50, null as unknown as number)).toBe('paid'); // total 0 ⇒ covered
    });
  });

  describe('assertGenericInvoiceTransition', () => {
    it('is a no-op when the status is not changing', () => {
      expect(() =>
        assertGenericInvoiceTransition('paid', undefined, 1000),
      ).not.toThrow();
      expect(() =>
        assertGenericInvoiceTransition('paid', 'paid', 1000),
      ).not.toThrow();
    });

    it.each(['draft', 'pending', 'partial', 'overdue'])(
      'blocks a fully-paid invoice from downgrading to %s',
      (to) => {
        expect(() => assertGenericInvoiceTransition('paid', to, 1000)).toThrow(
          BadRequestException,
        );
      },
    );

    it('blocks reverting any invoice with collected money to draft', () => {
      expect(() =>
        assertGenericInvoiceTransition('partial', 'draft', 500),
      ).toThrow(BadRequestException);
      expect(() =>
        assertGenericInvoiceTransition('overdue', 'draft', 250),
      ).toThrow(BadRequestException);
    });

    it.each(['paid', 'partial'])(
      'blocks a client-authored payment-derived transition to %s',
      (to) => {
        expect(() => assertGenericInvoiceTransition('pending', to, 0)).toThrow(
          BadRequestException,
        );
      },
    );

    it('allows forward / non-collecting transitions', () => {
      expect(() =>
        assertGenericInvoiceTransition('pending', 'overdue', 0),
      ).not.toThrow();
      // a never-collected invoice may still return to draft
      expect(() =>
        assertGenericInvoiceTransition('pending', 'draft', 0),
      ).not.toThrow();
    });
  });
});
