import { ErrorCode } from '../common/errors/error-codes';
import {
  mayDispatch,
  revalidateBeforeDelayedEffect,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import {
  auditOperation,
  loadExactDecisions,
  transitionOperation,
} from './provider-operation-store.helper';
import {
  entitlementDenialException,
  mandateEntitlementDenial,
  releaseReservation,
  reserveEntitlementBeforeDispatch,
} from './provider-operation-reservation.helper';
import {
  applyProviderResult,
  dispatchOnce,
} from './provider-operation-dispatch.helper';

jest.mock('./provider-operation-store.helper', () => ({
  transitionOperation: jest.fn(),
  auditOperation: jest.fn(),
  loadExactDecisions: jest.fn(),
}));
jest.mock('./provider-operation-records.helper', () => ({
  recordOperationRecordStatus: jest.fn(),
}));
jest.mock('./provider-operation-reservation.helper', () => ({
  ...jest.requireActual('./provider-operation-reservation.helper'),
  entitlementDenialException: jest.fn(),
  mandateEntitlementDenial: jest.fn(),
  releaseReservation: jest.fn(),
  reserveEntitlementBeforeDispatch: jest.fn(),
}));
jest.mock(
  '../common/graph-provider-money-messages-identity-policy-helper',
  () => ({
    ...jest.requireActual(
      '../common/graph-provider-money-messages-identity-policy-helper',
    ),
    mayDispatch: jest.fn(),
    revalidateBeforeDelayedEffect: jest.fn(),
  }),
);

const NOW = new Date('2026-11-01T00:00:00.000Z');
const intentOf = (over: Record<string, unknown> = {}) => ({
  id: 'int-1',
  state: 'REQUESTED',
  operation: 'PAYOUT',
  tenant_id: 'tenant-1',
  organization_id: 'org-1',
  provider: 'mpesa',
  account_ref: 'acct-1',
  environment: 'sandbox',
  country: 'KE',
  amount_minor: 100n,
  currency: 'KES',
  payer_id: 'payer-1',
  recipient_ref: null,
  obligation_ref: null,
  decision_id: 'dec-1',
  ...over,
});
const effect = { id: 'eff-1' };

function mk(
  adapter: unknown = { dispatch: jest.fn() },
  tx: Record<string, unknown> = {},
) {
  const txObj = {
    payment_methods_tokens: { create: jest.fn().mockResolvedValue({}) },
    ...tx,
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(txObj)),
    payment_methods_tokens: { findUnique: jest.fn().mockResolvedValue(null) },
  };
  const encryption = { encrypt: jest.fn((v: string) => `enc:${v}`) };
  return {
    deps: { prisma, adapter, encryption } as never,
    prisma,
    txObj,
    encryption,
  };
}

beforeEach(() => {
  (mayDispatch as jest.Mock).mockReset().mockReturnValue(true);
  (revalidateBeforeDelayedEffect as jest.Mock)
    .mockReset()
    .mockReturnValue({ outcome: 'allow', decisionId: 'dec-1' });
  (loadExactDecisions as jest.Mock).mockReset().mockResolvedValue([]);
  (transitionOperation as jest.Mock).mockReset().mockResolvedValue(true);
  (auditOperation as jest.Mock).mockReset().mockResolvedValue(undefined);
  (reserveEntitlementBeforeDispatch as jest.Mock)
    .mockReset()
    .mockResolvedValue({ outcome: 'allow' });
  (mandateEntitlementDenial as jest.Mock).mockReset().mockReturnValue(null);
  (releaseReservation as jest.Mock).mockReset().mockResolvedValue(undefined);
  (entitlementDenialException as jest.Mock)
    .mockReset()
    .mockImplementation((reason: string) => new Error(`denied:${reason}`));
});

describe('dispatchOnce', () => {
  it('does nothing for an intent that may no longer dispatch', async () => {
    (mayDispatch as jest.Mock).mockReturnValue(false);
    const m = mk();
    await expect(
      dispatchOnce(
        m.deps,
        intentOf() as never,
        effect as never,
        'actor-1',
        NOW,
      ),
    ).resolves.toEqual({ hostedEntryRef: null });
    expect(loadExactDecisions).not.toHaveBeenCalled();
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('fails the intent and audits when current authority no longer admits it', async () => {
    (revalidateBeforeDelayedEffect as jest.Mock).mockReturnValue({
      outcome: 'deny',
      reason: 'authority_revoked',
    });
    const m = mk();
    await expect(
      dispatchOnce(
        m.deps,
        intentOf() as never,
        effect as never,
        'actor-1',
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROVIDER_AUTHORITY_STALE });
    expect(transitionOperation).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      effect,
      'FAILED',
      { actorId: 'actor-1' },
    );
    expect(auditOperation).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'operation.admission.denied',
        outcome: 'authority_revoked',
      }),
    );
  });

  it('sends nothing when another request already claimed the intent', async () => {
    (transitionOperation as jest.Mock).mockResolvedValue(false);
    const adapter = { dispatch: jest.fn() };
    const m = mk(adapter);
    await expect(
      dispatchOnce(
        m.deps,
        intentOf() as never,
        effect as never,
        'actor-1',
        NOW,
      ),
    ).resolves.toEqual({ hostedEntryRef: null });
    expect(adapter.dispatch).not.toHaveBeenCalled();
  });

  it('treats a lost claim on an entitlement denial as no-op rather than failing twice', async () => {
    (reserveEntitlementBeforeDispatch as jest.Mock).mockResolvedValue({
      outcome: 'deny',
      reason: 'insufficient',
    });
    (transitionOperation as jest.Mock).mockResolvedValue(false);
    const m = mk();
    await expect(
      dispatchOnce(
        m.deps,
        intentOf() as never,
        effect as never,
        'actor-1',
        NOW,
      ),
    ).resolves.toEqual({ hostedEntryRef: null });
    expect(auditOperation).not.toHaveBeenCalled();
  });

  it('propagates an unexpected claim error without sending', async () => {
    const boom = new Error('db down');
    (transitionOperation as jest.Mock).mockRejectedValue(boom);
    const adapter = { dispatch: jest.fn() };
    const m = mk(adapter);
    await expect(
      dispatchOnce(
        m.deps,
        intentOf() as never,
        effect as never,
        'actor-1',
        NOW,
      ),
    ).rejects.toBe(boom);
    expect(adapter.dispatch).not.toHaveBeenCalled();
  });

  it('raises the entitlement denial after marking the intent failed and audited', async () => {
    (reserveEntitlementBeforeDispatch as jest.Mock).mockResolvedValue({
      outcome: 'deny',
      reason: 'insufficient',
    });
    const adapter = { dispatch: jest.fn() };
    const m = mk(adapter);
    await expect(
      dispatchOnce(
        m.deps,
        intentOf() as never,
        effect as never,
        'actor-1',
        NOW,
      ),
    ).rejects.toThrow('denied:insufficient');
    expect(auditOperation).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'operation.admission.denied',
        outcome: 'insufficient',
      }),
    );
    expect(adapter.dispatch).not.toHaveBeenCalled();
  });

  it('denies a mandate whose school entitlement has lapsed without reserving anything', async () => {
    (mandateEntitlementDenial as jest.Mock).mockReturnValue(
      'entitlement_lapsed',
    );
    const m = mk(undefined);
    const deps = {
      ...(m.deps as object),
      entitlements: {
        mandate: { check: jest.fn().mockResolvedValue('lapsed') },
        payout: {},
      },
    } as never;
    await expect(
      dispatchOnce(
        deps,
        intentOf({ operation: 'MANDATE' }) as never,
        effect as never,
        'actor-1',
        NOW,
      ),
    ).rejects.toThrow('denied:entitlement_lapsed');
    expect(reserveEntitlementBeforeDispatch).not.toHaveBeenCalled();
  });

  it('records an indeterminate outcome when the adapter throws after the claim', async () => {
    const adapter = {
      dispatch: jest.fn().mockRejectedValue(new Error('socket reset')),
    };
    const m = mk(adapter);
    await expect(
      dispatchOnce(
        m.deps,
        intentOf() as never,
        effect as never,
        'actor-1',
        NOW,
      ),
    ).resolves.toEqual({ hostedEntryRef: null });
    expect(auditOperation).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ action: 'operation.indeterminate' }),
    );
  });
});

describe('applyProviderResult token and release paths', () => {
  const ok = (over: Record<string, unknown> = {}) => ({
    outcome: 'SUCCEEDED',
    providerRef: 'ref-1',
    accountRef: 'acct-1',
    currency: 'KES',
    providerToken: 'tok-opaque-1',
    cardBrand: 'visa',
    cardLast4: '4242',
    hostedEntryRef: 'hosted-1',
    ...over,
  });
  const tokenIntent = (over: Record<string, unknown> = {}) =>
    intentOf({ operation: 'TOKENIZE', state: 'AWAITING_PROVIDER', ...over });

  it('releases the hold when the provider provably failed', async () => {
    const m = mk();
    await applyProviderResult(
      m.deps,
      intentOf({ state: 'AWAITING_PROVIDER' }) as never,
      effect as never,
      {
        outcome: 'FAILED',
        providerRef: null,
        accountRef: null,
        currency: null,
      } as never,
      'actor-1',
    );
    expect(releaseReservation).toHaveBeenCalledTimes(1);
  });

  it('stores only the encrypted token bound to tenant and payer and returns the hosted entry', async () => {
    const m = mk();
    await expect(
      applyProviderResult(
        m.deps,
        tokenIntent() as never,
        effect as never,
        ok() as never,
        'actor-1',
      ),
    ).resolves.toEqual({ hostedEntryRef: 'hosted-1' });
    expect(m.encryption.encrypt).toHaveBeenCalledWith('tok-opaque-1');
    const data = (m.txObj.payment_methods_tokens.create as jest.Mock).mock
      .calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 'tenant-1',
      payer_id: 'payer-1',
      intent_ref: 'int-1',
      provider_token_ciphertext: 'enc:tok-opaque-1',
    });
    expect(data.provider_token_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(data)).not.toContain('"tok-opaque-1"');
  });

  it('skips binding when the intent has no payer', async () => {
    const m = mk();
    await applyProviderResult(
      m.deps,
      tokenIntent({ payer_id: null }) as never,
      effect as never,
      ok() as never,
      'actor-1',
    );
    expect(m.txObj.payment_methods_tokens.create).not.toHaveBeenCalled();
  });

  it('quarantines a token already bound elsewhere and returns no hosted entry', async () => {
    const m = mk();
    m.prisma.payment_methods_tokens.findUnique.mockResolvedValue({
      id: 'bound',
    });
    await expect(
      applyProviderResult(
        m.deps,
        tokenIntent() as never,
        effect as never,
        ok() as never,
        'actor-1',
      ),
    ).resolves.toEqual({ hostedEntryRef: null });
    expect(m.txObj.payment_methods_tokens.create).not.toHaveBeenCalled();
    expect(releaseReservation).not.toHaveBeenCalled();
    expect(auditOperation).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'operation.quarantined',
        outcome: 'FAILED',
      }),
    );
  });
});
