import { describe, it, expect } from 'vitest';
import {
  PAYMENT_METHODS,
  INVOICE_STATUS,
  INVOICE_STATUSES,
  PAYMENT_STATUS,
  PAYMENT_STATUSES,
  FEE_CATEGORIES,
  FEE_TYPES,
  BILLING_FREQUENCIES,
  CURRENCIES,
} from '@/lib/constants/finance';

describe('finance constants', () => {
  // ------------------------------------------------------------------ PAYMENT_METHODS
  describe('PAYMENT_METHODS', () => {
    it('is an array', () => {
      expect(Array.isArray(PAYMENT_METHODS)).toBe(true);
    });

    it('contains mpesa', () => {
      const values = PAYMENT_METHODS.map((m) => m.value);
      expect(values).toContain('mpesa');
    });

    it('contains mtn_momo', () => {
      const values = PAYMENT_METHODS.map((m) => m.value);
      expect(values).toContain('mtn_momo');
    });

    it('contains airtel_money', () => {
      const values = PAYMENT_METHODS.map((m) => m.value);
      expect(values).toContain('airtel_money');
    });

    it('contains bank_transfer, card, cash, check', () => {
      const values = PAYMENT_METHODS.map((m) => m.value);
      expect(values).toContain('bank_transfer');
      expect(values).toContain('card');
      expect(values).toContain('cash');
      expect(values).toContain('check');
    });

    it('every entry has value and label', () => {
      expect(PAYMENT_METHODS.length).toBeGreaterThan(0);
      for (const method of PAYMENT_METHODS) {
        expect(typeof method.value).toBe('string');
        expect(typeof method.label).toBe('string');
        expect(method.value.length).toBeGreaterThan(0);
        expect(method.label.length).toBeGreaterThan(0);
      }
    });
  });

  // ------------------------------------------------------------------ INVOICE_STATUS
  describe('INVOICE_STATUS', () => {
    it('has DRAFT value "draft"', () => {
      expect(INVOICE_STATUS.DRAFT).toBe('draft');
    });

    it('has PENDING value "pending"', () => {
      expect(INVOICE_STATUS.PENDING).toBe('pending');
    });

    it('has PARTIAL value "partial"', () => {
      expect(INVOICE_STATUS.PARTIAL).toBe('partial');
    });

    it('has PAID value "paid"', () => {
      expect(INVOICE_STATUS.PAID).toBe('paid');
    });

    it('has OVERDUE value "overdue"', () => {
      expect(INVOICE_STATUS.OVERDUE).toBe('overdue');
    });

    it('has CANCELLED value "cancelled"', () => {
      expect(INVOICE_STATUS.CANCELLED).toBe('cancelled');
    });

    it('has exactly 6 statuses', () => {
      expect(Object.keys(INVOICE_STATUS)).toHaveLength(6);
    });
  });

  // ------------------------------------------------------------------ INVOICE_STATUSES
  describe('INVOICE_STATUSES', () => {
    it('has one entry per INVOICE_STATUS key', () => {
      expect(INVOICE_STATUSES.length).toBe(Object.keys(INVOICE_STATUS).length);
    });

    it('every entry has value, label, color', () => {
      expect(INVOICE_STATUSES.length).toBeGreaterThan(0);
      for (const status of INVOICE_STATUSES) {
        expect(typeof status.value).toBe('string');
        expect(typeof status.label).toBe('string');
        expect(typeof status.color).toBe('string');
      }
    });

    it('values align with INVOICE_STATUS constants', () => {
      const statusValues = INVOICE_STATUSES.map((s) => s.value);
      expect(statusValues).toContain(INVOICE_STATUS.DRAFT);
      expect(statusValues).toContain(INVOICE_STATUS.PAID);
      expect(statusValues).toContain(INVOICE_STATUS.OVERDUE);
    });
  });

  // ------------------------------------------------------------------ PAYMENT_STATUS
  describe('PAYMENT_STATUS', () => {
    it('has PENDING "pending"', () => {
      expect(PAYMENT_STATUS.PENDING).toBe('pending');
    });

    it('has COMPLETED "completed"', () => {
      expect(PAYMENT_STATUS.COMPLETED).toBe('completed');
    });

    it('has FAILED "failed"', () => {
      expect(PAYMENT_STATUS.FAILED).toBe('failed');
    });

    it('has REFUNDED "refunded"', () => {
      expect(PAYMENT_STATUS.REFUNDED).toBe('refunded');
    });

    it('has CANCELLED "cancelled"', () => {
      expect(PAYMENT_STATUS.CANCELLED).toBe('cancelled');
    });
  });

  // ------------------------------------------------------------------ PAYMENT_STATUSES
  describe('PAYMENT_STATUSES', () => {
    it('has one entry per PAYMENT_STATUS key', () => {
      expect(PAYMENT_STATUSES.length).toBe(Object.keys(PAYMENT_STATUS).length);
    });

    it('every entry has value, label, color', () => {
      expect(PAYMENT_STATUSES.length).toBeGreaterThan(0);
      for (const status of PAYMENT_STATUSES) {
        expect(typeof status.value).toBe('string');
        expect(typeof status.label).toBe('string');
        expect(typeof status.color).toBe('string');
      }
    });
  });

  // ------------------------------------------------------------------ FEE_CATEGORIES
  describe('FEE_CATEGORIES', () => {
    it('contains tuition', () => {
      const values = FEE_CATEGORIES.map((f) => f.value);
      expect(values).toContain('tuition');
    });

    it('contains boarding, transport, exam, lunch', () => {
      const values = FEE_CATEGORIES.map((f) => f.value);
      expect(values).toContain('boarding');
      expect(values).toContain('transport');
      expect(values).toContain('exam');
      expect(values).toContain('lunch');
    });

    it('every entry has value and label', () => {
      expect(FEE_CATEGORIES.length).toBeGreaterThan(0);
      for (const cat of FEE_CATEGORIES) {
        expect(typeof cat.value).toBe('string');
        expect(typeof cat.label).toBe('string');
      }
    });
  });

  // ------------------------------------------------------------------ FEE_TYPES alias
  describe('FEE_TYPES', () => {
    it('is the same reference as FEE_CATEGORIES', () => {
      expect(FEE_TYPES).toBe(FEE_CATEGORIES);
    });
  });

  // ------------------------------------------------------------------ BILLING_FREQUENCIES
  describe('BILLING_FREQUENCIES', () => {
    it('contains one_time', () => {
      const values = BILLING_FREQUENCIES.map((f) => f.value);
      expect(values).toContain('one_time');
    });

    it('contains per_term, per_semester, annual, monthly', () => {
      const values = BILLING_FREQUENCIES.map((f) => f.value);
      expect(values).toContain('per_term');
      expect(values).toContain('per_semester');
      expect(values).toContain('annual');
      expect(values).toContain('monthly');
    });

    it('every entry has value and label', () => {
      expect(BILLING_FREQUENCIES.length).toBeGreaterThan(0);
      for (const freq of BILLING_FREQUENCIES) {
        expect(typeof freq.value).toBe('string');
        expect(typeof freq.label).toBe('string');
      }
    });
  });

  // ------------------------------------------------------------------ CURRENCIES
  describe('CURRENCIES', () => {
    it('contains KES (Kenyan Shilling)', () => {
      const codes = CURRENCIES.map((c) => c.code);
      expect(codes).toContain('KES');
    });

    it('contains USD, EUR, GBP', () => {
      const codes = CURRENCIES.map((c) => c.code);
      expect(codes).toContain('USD');
      expect(codes).toContain('EUR');
      expect(codes).toContain('GBP');
    });

    it('contains African currencies UGX, TZS, RWF', () => {
      const codes = CURRENCIES.map((c) => c.code);
      expect(codes).toContain('UGX');
      expect(codes).toContain('TZS');
      expect(codes).toContain('RWF');
    });

    it('every entry has code, symbol, and name', () => {
      expect(CURRENCIES.length).toBeGreaterThan(0);
      for (const currency of CURRENCIES) {
        expect(typeof currency.code).toBe('string');
        expect(typeof currency.symbol).toBe('string');
        expect(typeof currency.name).toBe('string');
        expect(currency.code.length).toBeGreaterThan(0);
      }
    });

    it('KES has symbol KSh', () => {
      const kes = CURRENCIES.find((c) => c.code === 'KES');
      expect(kes?.symbol).toBe('KSh');
    });
  });
});
