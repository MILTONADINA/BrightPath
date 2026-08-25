import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { post },
}));

import { resendSubscriptionInvoice } from '@/lib/api/financial/subscriptions';

describe('resendSubscriptionInvoice', () => {
  beforeEach(() => post.mockReset());

  it('keeps one operation id stable in the backend idempotency header', async () => {
    post.mockResolvedValue({ data: { sent: true } });
    await resendSubscriptionInvoice('invoice-1', 'operation-1');
    expect(post).toHaveBeenCalledWith(
      '/finance/subscription-invoices/invoice-1/resend',
      undefined,
      {
        headers: {
          'idempotency-key': 'subscription-invoice:invoice-1:operation-1',
        },
      },
    );
  });
});
