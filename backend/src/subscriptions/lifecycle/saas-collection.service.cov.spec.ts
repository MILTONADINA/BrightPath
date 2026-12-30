jest.mock('./saas-lifecycle-store.helper', () => ({
  advanceSubscription: jest.fn(),
  dbNow: jest.fn(),
  loadSubscriptionById: jest.fn(),
  recordTransition: jest.fn(),
  SERIALIZABLE: { isolationLevel: 'Serializable' },
}));

import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { feature93Metrics } from '../release/release-operation-metrics.helper';
import * as store from './saas-lifecycle-store.helper';
import { SaasCollectionService } from './saas-collection.service';

const NOW = new Date('2026-06-01T00:00:00Z');
const ACTOR = { userId: 'op-1' } as never;
const m = (f: unknown) => f as jest.Mock;

const sub = (over: Record<string, unknown> = {}) => ({
  id: 'sub-1',
  tenant_id: 'ten-1',
  status: 'active',
  version: 7,
  cancel_at_period_end: false,
  ...over,
});
const intent = (over: Record<string, unknown> = {}) => ({
  id: 'int-1',
  tenant_id: 'ten-1',
  subscription_id: 'sub-1',
  term_id: 'term-1',
  effect_id: 'eff-1',
  status: 'pending',
  version: 2,
  amount: new Prisma.Decimal('50'),
  currency: 'USD',
  evidence_ref: null,
  provider_ref: null,
  settled_amount: null,
  ...over,
});
const term = {
  id: 'term-1',
  status: 'pending',
  starts_at: new Date('2026-06-01'),
  ends_at: new Date('2026-07-01'),
};

function build(i: unknown = intent(), s: unknown = sub()) {
  const tx = {
    collection_intents: {
      findFirst: jest.fn().mockResolvedValue(i),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirstOrThrow: jest
        .fn()
        .mockResolvedValue(intent({ status: 'settled' })),
    },
    subscription_terms: {
      findFirstOrThrow: jest.fn().mockResolvedValue(term),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const prisma = {
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  const audit = {};
  m(store.loadSubscriptionById).mockResolvedValue(s);
  return {
    tx,
    audit,
    svc: new SaasCollectionService(prisma as never, audit as never),
  };
}

const dto = (over: Record<string, unknown> = {}) =>
  ({
    effect_id: 'eff-1',
    outcome: 'settled',
    evidence_ref: 'ev',
    settled_amount: '50',
    currency: 'USD',
    ...over,
  }) as never;

describe('SaasCollectionService.reconcile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    m(store.dbNow).mockResolvedValue(NOW);
    m(store.advanceSubscription).mockResolvedValue(8);
  });

  it('hides an intent that is not this subscription/tenant and rejects a foreign effect', async () => {
    const a = build(null);
    await expect(
      a.svc.reconcile('sub-1', 'int-1', dto(), ACTOR),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(a.tx.collection_intents.findFirst).toHaveBeenCalledWith({
      where: { id: 'int-1', tenant_id: 'ten-1', subscription_id: 'sub-1' },
    });
    const b = build(intent({ effect_id: 'other' }));
    await expect(
      b.svc.reconcile('sub-1', 'int-1', dto(), ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.SUBSCRIPTION_EFFECT_MISMATCH,
    });
  });

  it('converges a duplicate outcome without writing and counts it', async () => {
    const { tx, svc } = build(intent({ status: 'settled' }));
    const before = feature93Metrics.renewal_duplicate_converged_total;
    const out = await svc.reconcile('sub-1', 'int-1', dto(), ACTOR);
    expect(out.converged).toBe(true);
    expect(tx.collection_intents.updateMany).not.toHaveBeenCalled();
    expect(feature93Metrics.renewal_duplicate_converged_total).toBe(before + 1);
  });

  it('refuses an invalid edge and a settlement with wrong amount/currency or no evidence', async () => {
    const a = build(intent({ status: 'failed' }));
    await expect(
      a.svc.reconcile(
        'sub-1',
        'int-1',
        dto({ outcome: 'indeterminate' }),
        ACTOR,
      ),
    ).rejects.toBeDefined();
    const b = build();
    await expect(
      b.svc.reconcile(
        'sub-1',
        'int-1',
        dto({ settled_amount: '49', currency: 'EUR', evidence_ref: undefined }),
        ACTOR,
      ),
    ).rejects.toBeDefined();
    await expect(
      b.svc.reconcile(
        'sub-1',
        'int-1',
        dto({ settled_amount: undefined }),
        ACTOR,
      ),
    ).rejects.toBeDefined();
    expect(b.tx.collection_intents.updateMany).not.toHaveBeenCalled();
  });

  it('refuses when the optimistic intent update loses the race', async () => {
    const { tx, svc } = build();
    tx.collection_intents.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      svc.reconcile('sub-1', 'int-1', dto(), ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.SUBSCRIPTION_STALE_VERSION,
    });
    expect(tx.collection_intents.updateMany.mock.calls[0][0].where).toEqual({
      id: 'int-1',
      tenant_id: 'ten-1',
      version: 2,
    });
  });

  it('settlement on an active subscription activates the term and records a renewal', async () => {
    const { tx, svc, audit } = build();
    const out = await svc.reconcile('sub-1', 'int-1', dto(), ACTOR);
    expect(out.converged).toBe(false);
    expect(tx.subscription_terms.updateMany).toHaveBeenCalledWith({
      where: { id: 'term-1', tenant_id: 'ten-1', status: 'pending' },
      data: { status: 'active' },
    });
    expect(store.advanceSubscription).toHaveBeenCalledWith(
      tx,
      expect.anything(),
      7,
      {
        current_period_start: term.starts_at,
        current_period_end: term.ends_at,
      },
      NOW,
    );
    expect(store.recordTransition).toHaveBeenCalledWith(
      tx,
      audit,
      expect.anything(),
      ACTOR,
      expect.objectContaining({
        transition: 'renewed',
        toStatus: 'active',
        fromVersion: 7,
        toVersion: 8,
        evidenceRef: 'ev',
      }),
    );
  });

  it('settlement on a reactivation-pending subscription reactivates it', async () => {
    const { svc } = build(intent(), sub({ status: 'reactivation_pending' }));
    await svc.reconcile('sub-1', 'int-1', dto(), ACTOR);
    expect(m(store.advanceSubscription).mock.calls[0][3]).toEqual(
      expect.objectContaining({ status: 'active' }),
    );
    expect(m(store.recordTransition).mock.calls[0][4]).toEqual(
      expect.objectContaining({
        toStatus: 'active',
        fromStatus: 'reactivation_pending',
      }),
    );
  });

  it('settlement after cancellation is recorded but does not extend service', async () => {
    const { tx, svc } = build(intent(), sub({ cancel_at_period_end: true }));
    await svc.reconcile('sub-1', 'int-1', dto(), ACTOR);
    expect(tx.subscription_terms.updateMany.mock.calls[0][0].data).toEqual({
      status: 'cancelled',
    });
    expect(store.advanceSubscription).not.toHaveBeenCalled();
  });

  it('a failed outcome marks the term collection_failed and a no-op status skips the update', async () => {
    const { tx, svc } = build();
    await svc.reconcile(
      'sub-1',
      'int-1',
      dto({ outcome: 'failed', settled_amount: undefined }),
      ACTOR,
    );
    expect(tx.subscription_terms.updateMany.mock.calls[0][0].data).toEqual({
      status: 'collection_failed',
    });
    const b = build();
    b.tx.subscription_terms.findFirstOrThrow.mockResolvedValue({
      ...term,
      status: 'pending',
    });
    await b.svc.reconcile(
      'sub-1',
      'int-1',
      dto({ outcome: 'indeterminate', settled_amount: undefined }),
      ACTOR,
    );
    expect(b.tx.subscription_terms.updateMany).not.toHaveBeenCalled();
    expect(store.advanceSubscription).not.toHaveBeenCalled();
  });
});
