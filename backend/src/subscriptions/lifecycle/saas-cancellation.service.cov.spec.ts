jest.mock('./saas-lifecycle-store.helper', () => ({
  advanceSubscription: jest.fn(),
  dbNow: jest.fn(),
  loadEffectivePolicy: jest.fn(),
  loadIntentFacts: jest.fn(),
  loadSubscriptionForTenant: jest.fn(),
  recordTransition: jest.fn(),
  SERIALIZABLE: { isolationLevel: 'Serializable' },
}));
jest.mock(
  '../../common/graph-workflow-account-release-recovery-policy-helper',
  () => ({
    ...jest.requireActual(
      '../../common/graph-workflow-account-release-recovery-policy-helper',
    ),
    validateCancellationEffectiveAt: jest.fn(),
  }),
);

import { ErrorCode } from '../../common/errors/error-codes';
import {
  semanticDigest,
  validateCancellationEffectiveAt,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';
import * as store from './saas-lifecycle-store.helper';
import { SaasCancellationService } from './saas-cancellation.service';

const NOW = new Date('2026-06-01T00:00:00Z');
const EFFECTIVE = '2026-06-10T00:00:00Z';
const ACTOR = { userId: 'op', kind: 'operator' } as never;
const m = (f: unknown) => f as jest.Mock;
const DTO = {
  intent_id: 'i1',
  effective_at: EFFECTIVE,
  reason: 'closing',
  base_version: 3,
} as never;
const DIGEST = semanticDigest({ effective_at: EFFECTIVE, reason: 'closing' });

const record = (over: Record<string, unknown> = {}) => ({
  id: 'can-1',
  subscription_id: 'sub-1',
  intent_id: 'i1',
  effective_at: new Date(EFFECTIVE),
  reason: 'closing',
  consequences: { currencies: [] },
  actor_user_id: 'op',
  request_digest: DIGEST,
  ...over,
});

function build(sub: Record<string, unknown> = {}) {
  const tx = {
    // The authority predicate; the database itself is proven in the chain test.
    $queryRaw: jest.fn().mockResolvedValue([
      {
        allowed: true,
        factor_id: 'factor-1',
        elevated_at: NOW,
        principal_epoch: 0,
      },
    ]),
    subscription_cancellations: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue(record()),
    },
  };
  const prisma = {
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  m(store.loadSubscriptionForTenant).mockResolvedValue({
    id: 'sub-1',
    tenant_id: 'ten-1',
    status: 'active',
    cancel_at_period_end: false,
    current_period_end: new Date('2026-07-01T00:00:00Z'),
    ...sub,
  });
  return {
    tx,
    prisma,
    audit: {},
    svc: new SaasCancellationService(prisma as never, {} as never),
  };
}

describe('SaasCancellationService.cancel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    m(store.dbNow).mockResolvedValue(NOW);
    m(store.loadEffectivePolicy).mockResolvedValue(null);
    m(store.loadIntentFacts).mockResolvedValue([]);
    m(store.advanceSubscription).mockResolvedValue(4);
    m(validateCancellationEffectiveAt).mockReturnValue(null);
  });

  it('replays the same intent and digest as the one record', async () => {
    const { tx, svc } = build();
    tx.subscription_cancellations.findFirst.mockResolvedValueOnce(record());
    const out = await svc.cancel('ten-1', DTO, ACTOR, 'sess');
    expect(tx.subscription_cancellations.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'ten-1', intent_id: 'i1' },
    });
    expect(out).toEqual(
      expect.objectContaining({
        id: 'can-1',
        replayed: true,
        tenant_retained: true,
      }),
    );
    expect(store.advanceSubscription).not.toHaveBeenCalled();
  });

  it('refuses the same intent reused for a different request', async () => {
    const { tx, svc } = build();
    tx.subscription_cancellations.findFirst.mockResolvedValueOnce(
      record({ request_digest: 'different' }),
    );
    await expect(svc.cancel('ten-1', DTO, ACTOR, 'sess')).rejects.toMatchObject(
      {
        code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      },
    );
  });

  it('a second cancellation with a new intent returns the first record', async () => {
    const { tx, svc } = build({ cancel_at_period_end: true });
    tx.subscription_cancellations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(record({ intent_id: 'first' }));
    const out = await svc.cancel('ten-1', DTO, ACTOR, 'sess');
    expect(out).toEqual(
      expect.objectContaining({ intent_id: 'first', replayed: true }),
    );
    expect(tx.subscription_cancellations.findFirst.mock.calls[1][0]).toEqual({
      where: { tenant_id: 'ten-1', subscription_id: 'sub-1' },
      orderBy: { created_at: 'desc' },
    });
  });

  it('refuses a subscription state that is not cancellable', async () => {
    const { svc } = build({ status: 'cancelled' });
    await expect(svc.cancel('ten-1', DTO, ACTOR, 'sess')).rejects.toBeDefined();
    expect(store.advanceSubscription).not.toHaveBeenCalled();
  });

  it('refuses a policy-invalid effective time and one after the service end', async () => {
    const a = build();
    m(validateCancellationEffectiveAt).mockReturnValue('IN_PAST');
    await expect(
      a.svc.cancel('ten-1', DTO, ACTOR, 'sess'),
    ).rejects.toMatchObject({
      code: ErrorCode.SUBSCRIPTION_EFFECTIVE_TIME_INVALID,
    });
    m(validateCancellationEffectiveAt).mockReturnValue(null);
    const b = build({ current_period_end: new Date('2026-06-05T00:00:00Z') });
    const err = await b.svc.cancel('ten-1', DTO, ACTOR, 'sess').catch((e) => e);
    expect(err.code).toBe(ErrorCode.SUBSCRIPTION_EFFECTIVE_TIME_INVALID);
    expect(JSON.stringify(err.getResponse())).toContain(
      'EFFECTIVE_AFTER_SERVICE_END',
    );
    expect(b.tx.subscription_cancellations.create).not.toHaveBeenCalled();
  });

  it('records a new cancellation, advancing the version and audit trail', async () => {
    const { tx, svc } = build();
    const out = await svc.cancel('ten-1', DTO, ACTOR, 'sess');
    expect(store.advanceSubscription).toHaveBeenCalledWith(
      tx,
      expect.anything(),
      3,
      expect.objectContaining({
        status: 'cancelled',
        cancel_at_period_end: true,
        current_period_end: new Date(EFFECTIVE),
      }),
      NOW,
    );
    expect(tx.subscription_cancellations.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: 'ten-1',
        subscription_id: 'sub-1',
        request_digest: DIGEST,
        actor_user_id: 'op',
      }),
    );
    expect(store.recordTransition).toHaveBeenCalledWith(
      tx,
      expect.anything(),
      expect.anything(),
      ACTOR,
      expect.objectContaining({
        transition: 'cancelled',
        toVersion: 4,
        intentId: 'i1',
      }),
    );
    expect(out.replayed).toBe(false);
  });
});

describe('SaasCancellationService authority', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses before any read or write of the record, as proven no effect', async () => {
    const { tx, svc } = build();
    tx.$queryRaw.mockResolvedValue([{ allowed: false }]);

    await expect(svc.cancel('ten-1', DTO, ACTOR, 'sess')).rejects.toMatchObject(
      {
        status: 403,
        provenNoEffect: true,
      },
    );
    expect(tx.subscription_cancellations.findFirst).not.toHaveBeenCalled();
    expect(tx.subscription_cancellations.create).not.toHaveBeenCalled();
    expect(store.advanceSubscription).not.toHaveBeenCalled();
  });
});
