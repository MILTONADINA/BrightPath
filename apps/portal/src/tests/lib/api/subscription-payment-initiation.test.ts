import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { post: (...args: unknown[]) => post(...args) },
}));

import {
  createSubscriptionStripeIntent,
  initiateSubscriptionMpesaPayment,
} from '@/lib/api/financial/subscription-payment-initiation';

describe('subscription payment initiation API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a card intent through Nest without sending amount or tenant', async () => {
    post.mockResolvedValue({
      data: {
        success: true,
        payment_intent_id: 'pi_1',
        client_secret: 'pi_1_secret',
        publishable_key: 'pk_test_browser',
      },
    });

    await expect(createSubscriptionStripeIntent('invoice-1')).resolves.toEqual(
      expect.objectContaining({ payment_intent_id: 'pi_1' }),
    );
    expect(post).toHaveBeenCalledWith(
      '/finance/subscription-payments/stripe/intent',
      { invoice_id: 'invoice-1' },
    );
    expect(post.mock.calls[0][1]).not.toHaveProperty('amount');
    expect(post.mock.calls[0][1]).not.toHaveProperty('tenant_id');
  });

  it('initiates M-Pesa through Nest without trusting a browser amount', async () => {
    post.mockResolvedValue({
      data: {
        success: true,
        checkout_request_id: 'ws_CO_1',
        merchant_request_id: 'mr_1',
        message: 'Prompt sent',
      },
    });

    await initiateSubscriptionMpesaPayment('invoice-2', '254712345678');
    expect(post).toHaveBeenCalledWith(
      '/finance/subscription-payments/mpesa/initiate',
      { invoice_id: 'invoice-2', phone_number: '254712345678' },
    );
    expect(post.mock.calls[0][1]).not.toHaveProperty('amount');
    expect(post.mock.calls[0][1]).not.toHaveProperty('tenant_id');
  });

  it('rejects malformed provider handoff responses instead of claiming success', async () => {
    post.mockResolvedValue({ data: { success: true } });
    await expect(createSubscriptionStripeIntent('invoice-1')).rejects.toThrow(
      'invalid card checkout',
    );
    await expect(
      initiateSubscriptionMpesaPayment('invoice-2', '254712345678'),
    ).rejects.toThrow('invalid M-Pesa response');
  });
});
