import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { settleSubscriptionPaymentInTransaction } from '../finance/mobile-money-settlement.queries';
import { reconcileStripeSubscriptionInTransaction } from '../finance/stripe-settlement.queries';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { decimalText } from './platform-payment-settlement.apply';
import { PlatformPaymentSettlementBinding } from './platform-payment-settlement.binding';

jest.mock('../finance/mobile-money-settlement.queries', () => ({
  settleSubscriptionPaymentInTransaction: jest.fn(),
}));
jest.mock('../finance/stripe-settlement.queries', () => ({
  reconcileStripeSubscriptionInTransaction: jest.fn(),
}));

const card = jest.mocked(reconcileStripeSubscriptionInTransaction);
const mobile = jest.mocked(settleSubscriptionPaymentInTransaction);
const scope = {
  tenantId: '22222222-2222-4222-8222-222222222222',
  schoolId: '33333333-3333-4333-8333-333333333333',
  paymentId: '11111111-1111-4111-8111-111111111111',
};
const paid = {
  provider: 'stripe',
  reference: 'pi_test1',
  amount_minor: '10000',
  currency: 'USD',
};

/** Each entry answers the next statement of the one transaction. */
async function fixture(...answers: unknown[][]) {
  const log: string[] = [];
  const tx = {
    $queryRaw: jest.fn(() => Promise.resolve(answers.shift() ?? [])),
  };
  const transaction = jest.fn(
    async (body: (client: typeof tx) => Promise<unknown>) => {
      const value = await body(tx);
      log.push('commit');
      return value;
    },
  );
  const invalidateTenantCache = jest.fn((tenantId: string) => {
    log.push(`invalidate:${tenantId}`);
    return Promise.resolve();
  });
  // Resolved by Nest, so the constructor's two dependencies are proven too.
  const module = await Test.createTestingModule({
    providers: [
      PlatformPaymentSettlementBinding,
      { provide: PrismaService, useValue: { $transaction: transaction } },
      {
        provide: SubscriptionCacheService,
        useValue: { invalidateTenantCache },
      },
    ],
  }).compile();
  const binding = module.get(PlatformPaymentSettlementBinding);
  return { binding, tx, transaction, invalidateTenantCache, log };
}
const claimed = [{ id: scope.paymentId }];
const row = (status: string) => [{ status }];
let errors: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  errors = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
});

describe('Feature 93 settlement binding', () => {
  it.each([
    ['1', '0.01'],
    ['10000', '100.00'],
    ['99999999', '999999.99'],
  ])('S-4 writes %s minor units as %s', (minor, text) => {
    expect(decimalText(minor)).toBe(text);
  });

  it('S-4 and S-8 settles a card attempt, then drops the cache', async () => {
    const f = await fixture([paid], claimed, row('completed'));
    await expect(f.binding.settle(scope)).resolves.toBe('settled');
    expect(card).toHaveBeenCalledWith(
      f.tx,
      expect.objectContaining({
        tenant_id: scope.tenantId,
        payment_reference: 'pi_test1',
        from_status: 'pending',
        status: 'completed',
        provider_amount: '100.00',
        provider_currency: 'USD',
        provider_livemode: false,
        provider_source: 'platform',
      }),
      false,
    );
    expect(mobile).not.toHaveBeenCalled();
    expect(f.log).toEqual(['commit', `invalidate:${scope.tenantId}`]);
    expect(f.transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
  });

  it('S-4 settles an M-Pesa attempt with its own reference', async () => {
    const f = await fixture(
      [{ ...paid, provider: 'mpesa', reference: 'ck-1', currency: 'KES' }],
      claimed,
      row('refund_required'),
    );
    await expect(f.binding.settle(scope)).resolves.toBe('refund_required');
    expect(mobile).toHaveBeenCalledWith(
      f.tx,
      expect.objectContaining({
        kind: 'subscription',
        provider: 'mpesa',
        payment_id: scope.paymentId,
        tenant_id: scope.tenantId,
        provider_reference: 'ck-1',
        provider_amount: '100.00',
        provider_currency: 'KES',
      }),
    );
    expect(card).not.toHaveBeenCalled();
    expect(f.invalidateTenantCache).toHaveBeenCalledWith(scope.tenantId);
  });

  it.each([
    ['completed', 'settled'],
    ['refund_required', 'refund_required'],
    ['failed', 'unsettled'],
  ])(
    'S-6 writes nothing for a row no longer waiting that reads %s',
    async (status, state) => {
      const f = await fixture([], row(status));
      await expect(f.binding.settle(scope)).resolves.toBe(state);
      expect(f.tx.$queryRaw).toHaveBeenCalledTimes(2);
      expect(card).not.toHaveBeenCalled();
      expect(f.invalidateTenantCache).toHaveBeenCalledTimes(
        state === 'unsettled' ? 0 : 1,
      );
    },
  );

  it.each([
    ['the reference was not taken', [[paid], []]],
    ['the finance function left the row', [[paid], claimed, row('pending')]],
    [
      'the card amount breaks the finance rules',
      [[{ ...paid, amount_minor: '0' }], claimed, row('completed')],
    ],
    [
      'the M-Pesa reference breaks the finance rules',
      [
        [{ ...paid, provider: 'mpesa', reference: 'ck 1', currency: 'KES' }],
        claimed,
        row('completed'),
      ],
    ],
  ])('S-1 rolls back and reads unsettled when %s', async (_, answers) => {
    const f = await fixture(...answers);
    await expect(f.binding.settle(scope)).resolves.toBe('unsettled');
    expect(f.log).toEqual([]);
    expect(errors).toHaveBeenCalledWith(
      expect.stringContaining(`${scope.paymentId} stayed unsettled`),
    );
  });

  it('S-8 keeps a settlement whose cache could not be dropped', async () => {
    const f = await fixture([paid], claimed, row('completed'));
    f.invalidateTenantCache.mockRejectedValueOnce(new Error('cache down'));
    await expect(f.binding.settle(scope)).resolves.toBe('settled');
    expect(errors).toHaveBeenCalledWith(
      expect.stringContaining('cache was not dropped: cache down'),
    );
  });
});
