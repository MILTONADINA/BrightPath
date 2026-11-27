import { BadRequestException } from '@nestjs/common';
import { readStripeReversalHeadroom } from './stripe-reversal-headroom.helper';

const args = {
  tenantId: '22222222-2222-4222-8222-222222222222',
  paymentId: '33333333-3333-4333-8333-333333333333',
  metadata: null as unknown,
};

function tx(rows: unknown[]) {
  return { $queryRaw: jest.fn().mockResolvedValue(rows) } as never;
}

describe('Stripe reversal headroom canonical state', () => {
  it('requires a complete versioned manual-refund representation', async () => {
    await expect(
      readStripeReversalHeadroom(tx([]), {
        ...args,
        metadata: { manual_refund_version: 'legacy' },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects duplicate and malformed durable effect identities', async () => {
    const valid = {
      effect_type: 'dispute',
      effect_id: 'dp_1',
      active_amount: '1.00',
      state: 'withdrawn',
    };
    await expect(
      readStripeReversalHeadroom(tx([valid, valid]), args),
    ).rejects.toThrow('financial history is not canonical');
    await expect(
      readStripeReversalHeadroom(
        tx([{ ...valid, effect_id: 'invalid identity' }]),
        args,
      ),
    ).rejects.toThrow('financial history is not canonical');
  });

  it.each([
    {
      effect_type: 'refund_aggregate',
      effect_id: 'wrong_aggregate',
      active_amount: '1.00',
      state: 'active',
    },
    {
      effect_type: 'dispute',
      effect_id: 'dp_1',
      active_amount: '0.00',
      state: 'withdrawn',
    },
    {
      effect_type: 'unknown',
      effect_id: 'unknown_1',
      active_amount: '0.00',
      state: 'failed',
    },
  ])('rejects a contradictory durable effect %#', async (row) => {
    await expect(readStripeReversalHeadroom(tx([row]), args)).rejects.toThrow(
      'financial history is not canonical',
    );
  });

  it('accepts failure markers without reopening reversal headroom', async () => {
    await expect(
      readStripeReversalHeadroom(
        tx([
          {
            effect_type: 'refund_failure',
            effect_id: 're_failed_1',
            active_amount: '0.00',
            state: 'failed',
          },
        ]),
        args,
      ),
    ).resolves.toEqual({
      manualMinor: 0n,
      providerRefundedMinor: 0n,
      activeDisputedMinor: 0n,
    });
  });

  it('prefers durable provider effects while retaining exact manual refunds', async () => {
    await expect(
      readStripeReversalHeadroom(
        tx([
          {
            effect_type: 'refund_aggregate',
            effect_id: 'charge_refunds',
            active_amount: '12.34',
            state: 'active',
          },
          {
            effect_type: 'dispute',
            effect_id: 'dp_1',
            active_amount: '5.00',
            state: 'withdrawn',
          },
        ]),
        {
          ...args,
          metadata: {
            manual_refund_version: 'v1',
            manual_refunded_amount: '2.00',
            refunded_amount: '99.00',
            stripe_disputed_amount: '88.00',
          },
        },
      ),
    ).resolves.toEqual({
      manualMinor: 200n,
      providerRefundedMinor: 1234n,
      activeDisputedMinor: 500n,
    });
  });
});
