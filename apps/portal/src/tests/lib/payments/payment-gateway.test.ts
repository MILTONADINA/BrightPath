/**
 * Tests for the unified payment gateway module
 */

import { describe, it, expect } from 'vitest';

// Mock gateway implementations before import
import { vi } from 'vitest';

vi.mock('@/lib/payments/gateways/mpesa-gateway', () => ({
  MpesaGateway: class MpesaGateway {
    initiatePayment = vi.fn();
    checkStatus = vi.fn();
  },
}));
vi.mock('@/lib/payments/gateways/airtel-gateway', () => ({
  AirtelMoneyGateway: class AirtelMoneyGateway {
    initiatePayment = vi.fn();
    checkStatus = vi.fn();
  },
}));
vi.mock('@/lib/payments/gateways/mtn-gateway', () => ({
  MtnMomoGateway: class MtnMomoGateway {
    initiatePayment = vi.fn();
    checkStatus = vi.fn();
  },
}));
vi.mock('@/lib/payments/gateways/stripe-gateway', () => ({
  StripeGateway: class StripeGateway {
    initiatePayment = vi.fn();
    checkStatus = vi.fn();
  },
}));

import {
  PaymentProvider,
  Currency,
  getPaymentGateway,
  detectProvider,
} from '@/lib/payments/payment-gateway';

describe('PaymentProvider enum', () => {
  it('has expected provider values', () => {
    expect(PaymentProvider.MPESA).toBe('mpesa');
    expect(PaymentProvider.AIRTEL_MONEY).toBe('airtel_money');
    expect(PaymentProvider.MTN_MOMO).toBe('mtn_momo');
    expect(PaymentProvider.STRIPE).toBe('stripe');
    expect(PaymentProvider.CASH).toBe('cash');
    expect(PaymentProvider.BANK_TRANSFER).toBe('bank_transfer');
    expect(PaymentProvider.CHEQUE).toBe('cheque');
  });
});

describe('Currency enum', () => {
  it('has African currency codes', () => {
    expect(Currency.KES).toBe('KES');
    expect(Currency.UGX).toBe('UGX');
    expect(Currency.TZS).toBe('TZS');
    expect(Currency.NGN).toBe('NGN');
    expect(Currency.GHS).toBe('GHS');
    expect(Currency.ZAR).toBe('ZAR');
    expect(Currency.USD).toBe('USD');
  });
});

describe('getPaymentGateway', () => {
  it('returns a gateway for MPESA', () => {
    const gw = getPaymentGateway(PaymentProvider.MPESA);
    expect(gw).toBeDefined();
    expect(typeof gw.initiatePayment).toBe('function');
    expect(typeof gw.checkStatus).toBe('function');
  });

  it('returns a gateway for AIRTEL_MONEY', () => {
    const gw = getPaymentGateway(PaymentProvider.AIRTEL_MONEY);
    expect(gw).toBeDefined();
  });

  it('returns a gateway for MTN_MOMO', () => {
    const gw = getPaymentGateway(PaymentProvider.MTN_MOMO);
    expect(gw).toBeDefined();
  });

  it('returns a gateway for STRIPE', () => {
    const gw = getPaymentGateway(PaymentProvider.STRIPE);
    expect(gw).toBeDefined();
  });

  it('throws for unsupported providers', () => {
    expect(() => getPaymentGateway('unsupported' as PaymentProvider)).toThrow(
      /Unsupported payment provider/
    );
  });

  it('throws for CASH (no gateway implementation)', () => {
    expect(() => getPaymentGateway(PaymentProvider.CASH)).toThrow();
  });
});

describe('detectProvider', () => {
  it('detects M-Pesa for Kenya phone numbers (254)', () => {
    expect(detectProvider('254700000001')).toBe(PaymentProvider.MPESA);
  });

  it('detects M-Pesa for Kenya country code', () => {
    expect(detectProvider('0700000001', 'KE')).toBe(PaymentProvider.MPESA);
  });

  it('detects M-Pesa for Tanzania (255)', () => {
    expect(detectProvider('255755000001')).toBe(PaymentProvider.MPESA);
  });

  it('detects M-Pesa for Tanzania country code', () => {
    expect(detectProvider('0755000001', 'TZ')).toBe(PaymentProvider.MPESA);
  });

  it('detects Airtel Money for Uganda (256)', () => {
    expect(detectProvider('256700000001')).toBe(PaymentProvider.AIRTEL_MONEY);
  });

  it('detects Airtel Money for Uganda country code', () => {
    expect(detectProvider('0700000001', 'UG')).toBe(PaymentProvider.AIRTEL_MONEY);
  });

  it('detects MTN MoMo for Nigeria (234)', () => {
    expect(detectProvider('2348000000001')).toBe(PaymentProvider.MTN_MOMO);
  });

  it('detects MTN MoMo for Ghana (233)', () => {
    expect(detectProvider('233244000001')).toBe(PaymentProvider.MTN_MOMO);
  });

  it('defaults to Stripe for unknown country/number', () => {
    expect(detectProvider('+1-800-000-0000')).toBe(PaymentProvider.STRIPE);
  });

  it('uses country code when phone prefix is ambiguous', () => {
    expect(detectProvider('0800000001', 'NG')).toBe(PaymentProvider.MTN_MOMO);
  });

  it('strips non-numeric characters before matching', () => {
    // +254 with spaces
    expect(detectProvider('+254 700 000 001')).toBe(PaymentProvider.MPESA);
  });
});
