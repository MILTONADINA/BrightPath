import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { feature93Metrics } from '../release/release-operation-metrics.helper';
import * as store from './saas-lifecycle-store.helper';
import {
  convergeRenewal,
  findExistingTerm,
  replayRenewal,
} from './saas-renewal-replay.helper';

const term = (over: Record<string, unknown> = {}) => ({
  id: 'term-1',
  tenant_id: 'ten-1',
  term_no: 2,
  intent_id: 'int-1',
  request_digest: 'dig',
  starts_at: new Date('2026-01-01T00:00:00Z'),
  ends_at: new Date('2026-02-01T00:00:00Z'),
  plan_version_id: 'pv',
  price_version_id: 'prv',
  currency: 'USD',
  amount: '5',
  status: 'ACTIVE',
  source: 'RENEWAL',
  ...over,
});

const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(DomainException);
    return JSON.stringify((e as DomainException).getResponse());
  }
  throw new Error('expected rejection');
};

describe('saas renewal replay helper', () => {
  afterEach(() => jest.restoreAllMocks());

  it('looks the term up by intent or term number inside the tenant/subscription', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    await findExistingTerm(
      { subscription_terms: { findFirst } } as never,
      't',
      's',
      {
        intent_id: 'i',
        term_no: 3,
      } as never,
    );
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 't',
        subscription_id: 's',
        OR: [{ intent_id: 'i' }, { term_no: 3 }],
      },
    });
  });

  it('rejects the same intent with a different digest as intent reuse', async () => {
    const out = await codeOf(
      replayRenewal({} as never, term() as never, 'other', 'int-1'),
    );
    expect(out).toContain(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
  });

  it('rejects a different intent for an existing term as term exists', async () => {
    const out = await codeOf(
      replayRenewal({} as never, term() as never, 'other', 'int-2'),
    );
    expect(out).toContain(ErrorCode.SUBSCRIPTION_TERM_EXISTS);
  });

  it('refuses when the converged term has no collection intent', async () => {
    const tx = {
      collection_intents: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const out = await codeOf(
      replayRenewal(tx as never, term() as never, 'dig', 'int-1'),
    );
    expect(out).toContain(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
    expect(tx.collection_intents.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'ten-1', term_id: 'term-1' },
    });
  });

  it('convergeRenewal refuses when no term exists', async () => {
    jest
      .spyOn(store, 'loadSubscriptionById')
      .mockResolvedValue({ id: 's', tenant_id: 'ten-1' } as never);
    const tx = {
      subscription_terms: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const out = await codeOf(
      convergeRenewal(
        tx as never,
        's',
        { intent_id: 'i', term_no: 2 } as never,
        'dig',
      ),
    );
    expect(out).toContain(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
  });

  it('convergeRenewal replays the committed term and counts the duplicate', async () => {
    jest
      .spyOn(store, 'loadSubscriptionById')
      .mockResolvedValue({ id: 's', tenant_id: 'ten-1' } as never);
    const intent = {
      id: 'ci-1',
      tenant_id: 'ten-1',
      term_id: 'term-1',
      status: 'OPEN',
      amount: '5',
      currency: 'USD',
      subscription_id: 's',
      created_at: new Date('2026-01-01T00:00:00Z'),
    };
    const tx = {
      subscription_terms: { findFirst: jest.fn().mockResolvedValue(term()) },
      collection_intents: { findFirst: jest.fn().mockResolvedValue(intent) },
    };
    const before = feature93Metrics.renewal_duplicate_converged_total;
    const out = await convergeRenewal(
      tx as never,
      's',
      { intent_id: 'int-1', term_no: 2 } as never,
      'dig',
    );
    expect(out.converged).toBe(true);
    expect(out.term.term_no).toBe(2);
    expect(feature93Metrics.renewal_duplicate_converged_total).toBe(before + 1);
  });
});
