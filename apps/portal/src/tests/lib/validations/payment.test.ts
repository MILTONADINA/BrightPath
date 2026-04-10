import { describe, it, expect } from 'vitest';
import {
  invoiceSchema,
  paymentSchema,
  mpesaPaymentSchema,
} from '@/lib/validations/payment';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';
const FUTURE_DATE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

describe('invoiceSchema', () => {
  const validInvoice = {
    student_id: VALID_UUID,
    title: 'Term 1 Fees',
    total_amount: 25000,
    due_date: FUTURE_DATE,
    category: 'tuition' as const,
  };

  it('accepts a valid invoice', () => {
    expect(() => invoiceSchema.parse(validInvoice)).not.toThrow();
  });

  it('accepts optional description', () => {
    expect(() =>
      invoiceSchema.parse({ ...validInvoice, description: 'Full tuition for term 1' })
    ).not.toThrow();
  });

  it('accepts empty description', () => {
    expect(() =>
      invoiceSchema.parse({ ...validInvoice, description: '' })
    ).not.toThrow();
  });

  it('rejects invalid student_id', () => {
    expect(() =>
      invoiceSchema.parse({ ...validInvoice, student_id: 'bad-uuid' })
    ).toThrow();
  });

  it('rejects title shorter than 3 characters', () => {
    expect(() =>
      invoiceSchema.parse({ ...validInvoice, title: 'Hi' })
    ).toThrow();
  });

  it('rejects zero amount', () => {
    expect(() =>
      invoiceSchema.parse({ ...validInvoice, total_amount: 0 })
    ).toThrow();
  });

  it('rejects negative amount', () => {
    expect(() =>
      invoiceSchema.parse({ ...validInvoice, total_amount: -100 })
    ).toThrow();
  });

  it('rejects amount exceeding 10,000,000', () => {
    expect(() =>
      invoiceSchema.parse({ ...validInvoice, total_amount: 10000001 })
    ).toThrow();
  });

  it('rejects past due_date', () => {
    const past = new Date(Date.now() - 86400000);
    expect(() =>
      invoiceSchema.parse({ ...validInvoice, due_date: past })
    ).toThrow();
  });

  it('accepts all valid categories', () => {
    const categories = ['tuition', 'exam', 'uniform', 'transport', 'boarding', 'other'] as const;
    categories.forEach((category) => {
      expect(() =>
        invoiceSchema.parse({ ...validInvoice, category })
      ).not.toThrow();
    });
  });

  it('rejects invalid category', () => {
    expect(() =>
      invoiceSchema.parse({ ...validInvoice, category: 'library' })
    ).toThrow();
  });
});

describe('paymentSchema', () => {
  const validPayment = {
    invoice_id: VALID_UUID,
    amount: 5000,
    payment_method: 'mobile_money' as const,
  };

  it('accepts a valid payment', () => {
    expect(() => paymentSchema.parse(validPayment)).not.toThrow();
  });

  it('accepts optional reference_number', () => {
    expect(() =>
      paymentSchema.parse({ ...validPayment, reference_number: 'REF-001' })
    ).not.toThrow();
  });

  it('accepts empty reference_number string', () => {
    expect(() =>
      paymentSchema.parse({ ...validPayment, reference_number: '' })
    ).not.toThrow();
  });

  it('rejects reference_number with invalid chars', () => {
    expect(() =>
      paymentSchema.parse({ ...validPayment, reference_number: 'ref@001' })
    ).toThrow();
  });

  it('rejects zero amount', () => {
    expect(() =>
      paymentSchema.parse({ ...validPayment, amount: 0 })
    ).toThrow();
  });

  it('accepts all valid payment methods', () => {
    const methods = ['cash', 'bank_transfer', 'mobile_money', 'card', 'cheque'] as const;
    methods.forEach((payment_method) => {
      expect(() =>
        paymentSchema.parse({ ...validPayment, payment_method })
      ).not.toThrow();
    });
  });

  it('rejects invalid payment method', () => {
    expect(() =>
      paymentSchema.parse({ ...validPayment, payment_method: 'crypto' })
    ).toThrow();
  });

  it('accepts optional notes', () => {
    expect(() =>
      paymentSchema.parse({ ...validPayment, notes: 'Paid via M-Pesa' })
    ).not.toThrow();
  });
});

describe('mpesaPaymentSchema', () => {
  const validMpesa = {
    phone: '254712345678',
    amount: 5000,
    invoice_id: VALID_UUID,
    account_reference: 'REF-001',
  };

  it('accepts a valid M-Pesa payment', () => {
    expect(() => mpesaPaymentSchema.parse(validMpesa)).not.toThrow();
  });

  it('rejects phone not in 254XXXXXXXXX format', () => {
    expect(() =>
      mpesaPaymentSchema.parse({ ...validMpesa, phone: '0712345678' })
    ).toThrow();
    expect(() =>
      mpesaPaymentSchema.parse({ ...validMpesa, phone: '+254712345678' })
    ).toThrow();
  });

  it('rejects amount below 1', () => {
    expect(() =>
      mpesaPaymentSchema.parse({ ...validMpesa, amount: 0 })
    ).toThrow();
  });

  it('rejects amount above 300,000', () => {
    expect(() =>
      mpesaPaymentSchema.parse({ ...validMpesa, amount: 300001 })
    ).toThrow();
  });

  it('accepts boundary amount of 300,000', () => {
    expect(() =>
      mpesaPaymentSchema.parse({ ...validMpesa, amount: 300000 })
    ).not.toThrow();
  });

  it('rejects invalid invoice_id', () => {
    expect(() =>
      mpesaPaymentSchema.parse({ ...validMpesa, invoice_id: 'bad-id' })
    ).toThrow();
  });

  it('rejects account_reference with lowercase letters', () => {
    expect(() =>
      mpesaPaymentSchema.parse({ ...validMpesa, account_reference: 'ref-001' })
    ).toThrow();
  });

  it('rejects account_reference over 50 characters', () => {
    expect(() =>
      mpesaPaymentSchema.parse({ ...validMpesa, account_reference: 'A'.repeat(51) })
    ).toThrow();
  });
});
