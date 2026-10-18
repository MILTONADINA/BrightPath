import { describe, expect, it } from 'vitest';
import { gatewayPaymentUnavailableMessage } from '@/lib/payments/gateway-payment-eligibility';

describe('gatewayPaymentUnavailableMessage', () => {
  it.each(['stripe', 'mtn', 'airtel'] as const)(
    'allows %s to offer an exact sub-unit amount in a two-decimal currency',
    (gateway) => {
      expect(gatewayPaymentUnavailableMessage(gateway, '0.50', 'GHS')).toBeNull();
    },
  );

  it('explains the M-Pesa minimum and names an exact fallback', () => {
    expect(gatewayPaymentUnavailableMessage('mpesa', '0.50', 'KES')).toBe(
      'M-Pesa requires at least KES 1. Choose bank transfer or another available payment method.',
    );
  });

  it('does not offer M-Pesa for a different invoice currency', () => {
    expect(gatewayPaymentUnavailableMessage('mpesa', '5.00', 'GHS')).toContain(
      'M-Pesa settles KES invoices only',
    );
  });

  it('offers M-Pesa when a fractional KES balance admits a whole partial charge', () => {
    expect(gatewayPaymentUnavailableMessage('mpesa', '1499.50', 'KES')).toBeNull();
  });

  it.each([
    ['stripe', 'UGX'],
    ['mtn', 'UGX'],
    ['airtel', 'KES'],
  ] as const)('%s explains an unrepresentable fractional %s balance', (gateway, currency) => {
    expect(gatewayPaymentUnavailableMessage(gateway, '1.50', currency)).toContain(
      `whole ${currency} units`,
    );
  });

  it('fails closed for an absent currency instead of inventing a provider unit', () => {
    expect(gatewayPaymentUnavailableMessage('stripe', '0.50', undefined)).toBe(
      'Invoice currency is unavailable.',
    );
  });
});
