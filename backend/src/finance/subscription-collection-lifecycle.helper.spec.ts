import { PrismaService } from '../prisma/prisma.service';
import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import type { EncryptionService } from '../common/encryption.service';
import {
  FixtureProvider,
  approvingFixtureEntitlements,
} from '../common/fixtures/provider-operation-fixture-provider';
import {
  type ProviderOperationFakePrisma,
  createProviderOperationFakePrisma,
} from '../common/fixtures/provider-operation-fake-prisma';
import type { ProviderOperationGrantTable } from '../common/capabilities/provider-money-messages-identity.capabilities';
import {
  type MoneyOperation,
  type OperationState,
  OPERATION_STATE_MACHINES,
  canTransition,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderOperationsReadService } from './provider-operations-read.service';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';
import {
  handoffMpesaSubscriptionCollection,
  handoffStripeSubscriptionCollection,
  retireSubscriptionCollection,
} from './subscription-collection-lifecycle.helper';

const IDENTITY = {
  paymentId: '33333333-3333-4333-8333-333333333333',
  tenantId: '22222222-2222-4222-8222-222222222222',
  invoiceId: '11111111-1111-4111-8111-111111111111',
  localReference: 'mpesa-reservation:33333333-3333-4333-8333-333333333333',
};

describe('subscription collection lifecycle', () => {
  it('retires only the exact still-pending reservation', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      subscription_payments: { updateMany },
    } as unknown as PrismaService;
    await retireSubscriptionCollection(prisma, IDENTITY);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: IDENTITY.paymentId,
          tenant_id: IDENTITY.tenantId,
          invoice_id: IDENTITY.invoiceId,
          payment_reference: IDENTITY.localReference,
          status: 'pending',
        },
        data: expect.objectContaining({ status: 'failed' }),
      }),
    );
  });

  it('recovers a Stripe handoff whose update acknowledgement was lost', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const findFirst = jest.fn().mockResolvedValue({ id: IDENTITY.paymentId });
    const prisma = {
      subscription_payments: { updateMany, findFirst },
    } as unknown as PrismaService;
    await expect(
      handoffStripeSubscriptionCollection(prisma, IDENTITY, 'pi_exact'),
    ).resolves.toBeUndefined();
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: IDENTITY.tenantId,
          invoice_id: IDENTITY.invoiceId,
          payment_reference: 'pi_exact',
        }),
      }),
    );
  });

  it('does not report retirement when the owned pending row was not changed', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const prisma = {
      subscription_payments: { updateMany },
    } as unknown as PrismaService;
    await expect(
      retireSubscriptionCollection(prisma, IDENTITY),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('reports an uncertain Stripe handoff when neither the write nor exact reread proves it', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = {
      subscription_payments: { updateMany, findFirst },
    } as unknown as PrismaService;
    await expect(
      handoffStripeSubscriptionCollection(prisma, IDENTITY, 'pi_exact'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: IDENTITY.paymentId,
        tenant_id: IDENTITY.tenantId,
        invoice_id: IDENTITY.invoiceId,
        payment_reference: 'pi_exact',
        payment_method: 'card',
        status: 'pending',
      },
      select: { id: true },
    });
  });

  it('recovers an already mapped M-Pesa request before attempting an alias', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const findFirst = jest.fn().mockResolvedValue({ id: IDENTITY.paymentId });
    const raw = jest.fn();
    const tx = {
      subscription_payments: { updateMany, findFirst },
      $queryRaw: raw,
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as unknown as PrismaService;
    await expect(
      handoffMpesaSubscriptionCollection(prisma, IDENTITY, 'checkout-1'),
    ).resolves.toBe('mapped');
    expect(raw).not.toHaveBeenCalled();
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: IDENTITY.tenantId,
      payment_reference: 'checkout-1',
      payment_method: 'mpesa',
    });
  });

  it.each([null, [], 'not-an-alias', { checkout_request_id: 'other-request' }])(
    'rejects a malformed or mismatched persisted callback alias (%#)',
    async (payload) => {
      const updateMany = jest.fn().mockResolvedValue({ count: 0 });
      const findFirst = jest.fn().mockResolvedValue(null);
      const raw = jest.fn().mockResolvedValue([{ payload }]);
      const tx = {
        subscription_payments: { updateMany, findFirst },
        $queryRaw: raw,
      };
      const prisma = {
        $transaction: jest.fn((work: (client: typeof tx) => unknown) =>
          work(tx),
        ),
      } as unknown as PrismaService;
      await expect(
        handoffMpesaSubscriptionCollection(prisma, IDENTITY, 'checkout-1'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(updateMany).toHaveBeenCalledTimes(1);
    },
  );

  it('recovers the exact pre-existing alias and retries the same handoff', async () => {
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    const findFirst = jest.fn().mockResolvedValue(null);
    const payload = {
      reservation_id: IDENTITY.paymentId,
      tenant_id: IDENTITY.tenantId,
      invoice_id: IDENTITY.invoiceId,
      local_reference: IDENTITY.localReference,
      checkout_request_id: 'checkout-1',
    };
    const raw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ payload }]);
    const tx = {
      subscription_payments: { updateMany, findFirst },
      $queryRaw: raw,
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as unknown as PrismaService;
    jest.useFakeTimers({ now: new Date('2026-10-16T12:00:00.000Z') });
    try {
      await expect(
        handoffMpesaSubscriptionCollection(prisma, IDENTITY, 'checkout-1'),
      ).resolves.toBe('mapped');
      expect(raw).toHaveBeenCalledTimes(2);
      expect(updateMany).toHaveBeenCalledTimes(2);
      expect(updateMany.mock.calls[1][0]).toEqual(updateMany.mock.calls[0][0]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('durably aliases an indeterminate M-Pesa handoff for callback repair', async () => {
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 });
    const findFirst = jest.fn().mockResolvedValue(null);
    const alias = {
      reservation_id: IDENTITY.paymentId,
      tenant_id: IDENTITY.tenantId,
      invoice_id: IDENTITY.invoiceId,
      local_reference: IDENTITY.localReference,
      checkout_request_id: 'checkout-1',
    };
    const raw = jest.fn().mockResolvedValue([{ payload: alias }]);
    const tx = {
      subscription_payments: { updateMany, findFirst },
      $queryRaw: raw,
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as unknown as PrismaService;

    await expect(
      handoffMpesaSubscriptionCollection(prisma, IDENTITY, 'checkout-1'),
    ).resolves.toBe('aliased');
    expect(raw).toHaveBeenCalledTimes(1);
  });

  it('fails closed when a conflicting alias lookup is not exactly singular', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const findFirst = jest.fn().mockResolvedValue(null);
    const raw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { payload: { checkout_request_id: 'checkout-1' } },
        { payload: { checkout_request_id: 'checkout-1' } },
      ]);
    const tx = {
      subscription_payments: { updateMany, findFirst },
      $queryRaw: raw,
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as unknown as PrismaService;

    await expect(
      handoffMpesaSubscriptionCollection(prisma, IDENTITY, 'checkout-1'),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'PAYMENT_HANDOFF_UNCERTAIN' }),
    });
    expect(updateMany).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// Feature 75 D3 anchor (PRODUCT-D3-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY,
// BP-BLUEPRINT-0450-MANDATE-AC-001; FR-001, FR-002, FR-009). A recurring
// mandate is its own admitted provider operation: it runs through the real
// provider-operation service, an isolated FixtureProvider and the fake store,
// never through the collection handoff exercised above.
// ---------------------------------------------------------------------------
const P75_TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const P75_SCHOOL = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const P75_PAYER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const P75_GRANTS: ProviderOperationGrantTable = {
  'finance.mandate.create': ['finance'],
  'finance.operation.read': ['finance'],
  'finance.operation.reconcile': ['finance'],
};
const P75_ACTOR: ProviderOperationActor = {
  tenantId: P75_TENANT,
  userId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  roleRows: [{ role: 'finance', organization_id: null }],
  scope: { tenantWide: true, organizationIds: [] },
};
let p75Seq = 0;
const p75Uuid = (): string => {
  p75Seq += 1;
  return `f2f2f2f2-f2f2-4f2f-8f2f-${p75Seq.toString(16).padStart(12, 'f')}`;
};

function p75Setup(enabled: MoneyOperation[]) {
  const db = createProviderOperationFakePrisma();
  for (const operation of enabled) {
    db.provider_operation_decisions.rows.push({
      id: `dec-${operation}-${p75Uuid()}`,
      tenant_id: P75_TENANT,
      organization_id: P75_SCHOOL,
      family: 'MONEY',
      operation,
      provider: 'fixture',
      product_version: 'fixture-1',
      account_ref: 'acct-1',
      environment: 'SANDBOX',
      country: 'KE',
      currency: 'KES',
      evidence_digest: 'fixture',
      valid_from: new Date('2026-01-01T00:00:00Z'),
      valid_to: new Date('2099-01-01T00:00:00Z'),
      revoked_at: null,
    });
  }
  const fixture = new FixtureProvider();
  const encryption = {
    encrypt: (v: string) => `ciphertext:${v.length}`,
  } as unknown as EncryptionService;
  const prisma = db as unknown as PrismaService;
  return {
    db,
    fixture,
    service: new ProviderMoneyMessagesIdentityService(
      prisma,
      encryption,
      fixture,
      P75_GRANTS,
      approvingFixtureEntitlements(),
    ),
    reads: new ProviderOperationsReadService(
      prisma,
      encryption,
      fixture,
      P75_GRANTS,
    ),
  };
}

const p75MandateDto = (intent_id = p75Uuid()) => ({
  intent_id,
  organization_id: P75_SCHOOL,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
  amount_minor: '120000',
  currency: 'KES',
  payer_id: P75_PAYER,
  obligation_ref: 'plan-termly-1',
});

/** The effect's recorded path, asserting every step is a declared transition. */
function p75Path(
  db: ProviderOperationFakePrisma,
  effectId: string,
): OperationState[] {
  const declared = Object.keys(OPERATION_STATE_MACHINES.MANDATE);
  const rows = db.operation_effect_transitions.rows
    .filter((r) => r.effect_ref === effectId)
    .sort((a, b) => (a.sequence as number) - (b.sequence as number));
  let previous: OperationState | null = null;
  for (const row of rows) {
    const to = row.to_state as OperationState;
    expect(declared).toContain(to);
    expect(row.from_state ?? null).toBe(previous);
    if (previous !== null)
      expect(canTransition('MANDATE', previous, to)).toBe(true);
    previous = to;
  }
  return rows.map((r) => r.to_state as OperationState);
}

describe('subscription-collection-lifecycle', () => {
  it('recurring mandate advances only through declared states, keeps identity after response loss and denies when only collection is enabled', async () => {
    // 1. A valid mandate advances only through its declared states.
    const ok = p75Setup(['MANDATE']);
    ok.fixture.setScript({ MANDATE: 'SUCCEEDED' });
    const created = await ok.service.createMandate(P75_ACTOR, p75MandateDto());
    expect(created.state).toBe('SUCCEEDED');
    expect(p75Path(ok.db, created.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'SUCCEEDED',
    ]);
    expect(ok.db.mandates.rows).toEqual([
      expect.objectContaining({
        tenant_id: P75_TENANT,
        organization_id: P75_SCHOOL,
        payer_id: P75_PAYER,
        operation_effect_id: created.effect_id,
        amount_minor: 120000n,
        currency: 'KES',
        status: 'SUCCEEDED',
      }),
    ]);

    // 2. The provider response is lost after send: the outcome stays unknown,
    //    every retry returns the same intent and effect, nothing is resent,
    //    and reconciliation closes it by query (no second mandate).
    const lost = p75Setup(['MANDATE']);
    lost.fixture.setScript({ MANDATE: 'TIMEOUT_AFTER_SEND' });
    const dto = p75MandateDto();
    const first = await lost.service.createMandate(P75_ACTOR, dto);
    expect(first.state).toBe('INDETERMINATE');
    for (let i = 0; i < 10; i += 1) {
      const again = await lost.service.createMandate(P75_ACTOR, dto);
      expect(again).toMatchObject({
        id: first.id,
        effect_id: first.effect_id,
        state: 'INDETERMINATE',
      });
    }
    lost.fixture.setQueryOutcome('SUCCEEDED');
    const reconciled = await lost.reads.reconcile(P75_ACTOR, first.id);
    expect(reconciled).toMatchObject({
      id: first.id,
      effect_id: first.effect_id,
      state: 'SUCCEEDED',
    });
    expect(lost.fixture.dispatchCount('MANDATE')).toBe(1);
    expect(lost.db.operation_intents.rows).toHaveLength(1);
    expect(lost.db.operation_effects.rows).toHaveLength(1);
    expect(lost.db.mandates.rows).toHaveLength(1);
    expect(p75Path(lost.db, first.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'INDETERMINATE',
      'SUCCEEDED',
    ]);

    // 3. Proving collection or refund never admits a mandate: deny before effect.
    const collectionOnly = p75Setup(['COLLECTION', 'REFUND']);
    await expect(
      collectionOnly.service.createMandate(P75_ACTOR, p75MandateDto()),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
    expect(collectionOnly.fixture.calls).toHaveLength(0);
    expect(collectionOnly.db.operation_intents.rows).toHaveLength(0);
    expect(collectionOnly.db.operation_effects.rows).toHaveLength(0);
    expect(collectionOnly.db.mandates.rows).toHaveLength(0);
    expect(collectionOnly.db.audit_logs.rows.map((r) => r.action)).toEqual([
      'operation.admission.denied',
    ]);
  });
});
