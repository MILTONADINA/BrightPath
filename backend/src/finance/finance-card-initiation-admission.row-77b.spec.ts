import { FinanceGatewayStripeService } from './finance-gateway-stripe.service';
import type { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  reserveInvoicePaymentAttempt,
  resumeIndeterminateStripePaymentAttempt,
  stripeDuplicatePendingPaymentRef,
} from './pending-payment-idempotency.helper';
import { initiateReservedStripeIntent } from './stripe-intent-initiation.helper';

jest.mock('./finance-tenant-context.helper', () => ({
  resolveFinanceTenant: jest.fn().mockResolvedValue('tenant-1'),
}));
jest.mock('./finance-gateway-invoice.helper', () => ({
  resolveChargeContext: jest
    .fn()
    .mockResolvedValue({ currency: 'KES', balance: '100.00' }),
  isValidChargeAmount: jest.fn().mockReturnValue(true),
  assertCallerLinkedToInvoiceStudent: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./pending-payment-idempotency.helper', () => ({
  closeProviderCancelledStripeAttempt: jest.fn(),
  reserveInvoicePaymentAttempt: jest.fn(),
  resumeIndeterminateStripePaymentAttempt: jest.fn(),
  stripeDuplicatePendingPaymentRef: jest.fn().mockResolvedValue(null),
}));
jest.mock('./stripe-intent-initiation.helper', () => ({
  initiateReservedStripeIntent: jest.fn(),
}));

// Feature 73 FR-016/FR-017 + feature 55 FR-001 (triage row 77 part b): card
// initiation is a new provider effect and is admitted by an exact decision
// BEFORE a pending payment row is reserved or any intent is created. With no
// provider gate the real admission refuses; nothing is reserved or sent.
describe('card (Stripe) initiation admission before effect (row 77b)', () => {
  it('refuses an un-admitted collect before any reservation row or provider call', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const gateways = {
      getForCharge: jest.fn().mockResolvedValue({
        is_enabled: true,
        is_test_mode: false,
        publishable_key: 'pk_live_x',
        secret_key: 'sk_live_x',
      }),
    } as unknown as FinanceGatewaySettingsService;
    const service = new FinanceGatewayStripeService(
      {} as PrismaService,
      gateways,
    );
    await expect(
      service.createStripeIntent('u1', { invoiceId: 'inv', amount: '100.00' }),
    ).rejects.toBeDefined();
    expect(stripeDuplicatePendingPaymentRef).toHaveBeenCalledTimes(1);
    expect(resumeIndeterminateStripePaymentAttempt).not.toHaveBeenCalled();
    expect(reserveInvoicePaymentAttempt).not.toHaveBeenCalled();
    expect(initiateReservedStripeIntent).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
