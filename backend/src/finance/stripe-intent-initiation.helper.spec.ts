import { ErrorCode } from '../common/errors/error-codes';
import {
  markInvoicePaymentAttemptIndeterminate,
  PaymentAttemptReservation,
  releaseInvoicePaymentAttempt,
  stripeDuplicatePendingPaymentRef,
} from './pending-payment-idempotency.helper';
import { initiateReservedStripeIntent } from './stripe-intent-initiation.helper';
import { createStripePendingPayment } from './stripe-pending-payment.helper';
import { requestStripePaymentIntent } from './stripe-payment-intent-request.helper';
import type { PrismaService } from '../prisma/prisma.service';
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
import {
  containsCardNumberDeep,
  hasForbiddenCardField,
} from '../common/provider-card-canary.helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderOperationsReadService } from './provider-operations-read.service';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';

jest.mock('./pending-payment-idempotency.helper', () => ({
  markInvoicePaymentAttemptIndeterminate: jest.fn(),
  releaseInvoicePaymentAttempt: jest.fn(),
  stripeDuplicatePendingPaymentRef: jest.fn(),
}));
jest.mock('./stripe-pending-payment.helper', () => ({
  createStripePendingPayment: jest.fn(),
}));
jest.mock('./stripe-payment-intent-request.helper', () => ({
  requestStripePaymentIntent: jest.fn(),
}));

const markIndeterminate = jest.mocked(markInvoicePaymentAttemptIndeterminate);
const releaseAttempt = jest.mocked(releaseInvoicePaymentAttempt);
const duplicatePayment = jest.mocked(stripeDuplicatePendingPaymentRef);
const createPending = jest.mocked(createStripePendingPayment);
const requestIntent = jest.mocked(requestStripePaymentIntent);

const reservation: PaymentAttemptReservation = {
  key: 'attempt-key',
  token: 'attempt-token',
  tenantId: 'tenant-1',
  requestState: 'reserved',
};

const args = {
  reservation,
  secretKey: 'sk_test_exact',
  invoiceId: 'invoice-1',
  tenantId: 'tenant-1',
  studentId: 'student-1',
  organizationId: null,
  majorUnit: '12.34',
  minorUnit: 1234,
  currency: 'USD',
  livemode: false,
  nowMs: 1_000,
};

describe('Stripe intent durable handoff', () => {
  const logger = { error: jest.fn() };
  const prisma = {} as never;

  beforeEach(() => {
    jest.resetAllMocks();
    markIndeterminate.mockResolvedValue({
      ...reservation,
      requestState: 'indeterminate',
    });
    releaseAttempt.mockResolvedValue(undefined);
    duplicatePayment.mockResolvedValue(null);
    createPending.mockResolvedValue('payment-1');
  });

  it('releases the reservation after a definitive Stripe rejection', async () => {
    requestIntent.mockRejectedValue({
      type: 'StripeInvalidRequestError',
      message: 'invalid amount',
    });

    await expect(
      initiateReservedStripeIntent({ prisma, logger }, args),
    ).resolves.toBeNull();
    expect(releaseAttempt).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ requestState: 'indeterminate' }),
      'stripe',
    );
  });

  it('retains the reservation when an unclassified provider failure is indeterminate', async () => {
    requestIntent.mockRejectedValue('connection closed');

    await expect(
      initiateReservedStripeIntent({ prisma, logger }, args),
    ).resolves.toBeNull();
    expect(releaseAttempt).not.toHaveBeenCalled();
  });

  it('recognizes a nested definitive HTTP response without relying on a Stripe class', async () => {
    requestIntent.mockRejectedValue({ response: { status: 422 } });

    await expect(
      initiateReservedStripeIntent({ prisma, logger }, args),
    ).resolves.toBeNull();
    expect(releaseAttempt).toHaveBeenCalledTimes(1);
  });

  it('fails closed when both the pending write and duplicate lookup are unavailable', async () => {
    requestIntent.mockResolvedValue({
      paymentIntentId: 'pi_exact_1',
      clientSecret: 'secret-1',
    });
    createPending.mockRejectedValue(new Error('write failed'));
    duplicatePayment.mockRejectedValue(new Error('lookup failed'));

    await expect(
      initiateReservedStripeIntent({ prisma, logger }, args),
    ).rejects.toMatchObject({ code: ErrorCode.PAYMENT_GATEWAY_ERROR });
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('manual reconciliation is required'),
    );
  });

  it('adopts only the duplicate row carrying the same provider reference', async () => {
    requestIntent.mockResolvedValue({
      paymentIntentId: 'pi_exact_1',
      clientSecret: 'secret-1',
    });
    createPending.mockRejectedValue(new Error('write raced'));
    duplicatePayment.mockResolvedValue({
      paymentId: 'payment-existing',
      reference: 'pi_exact_1',
      status: 'pending',
      createdAt: new Date(0),
    });

    await expect(
      initiateReservedStripeIntent({ prisma, logger }, args),
    ).resolves.toEqual({
      paymentIntentId: 'pi_exact_1',
      clientSecret: 'secret-1',
      paymentId: 'payment-existing',
    });
  });
});

// ---------------------------------------------------------------------------
// Feature 75 D3 anchor (PRODUCT-D3-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY,
// BP-BLUEPRINT-0450-TOKENIZE-AC-001; FR-007, FR-008, FR-011). Card
// tokenization is its own admitted provider operation, separate from the
// Stripe collection intent above. It runs through the real provider-operation
// service, an isolated FixtureProvider and the fake store; none of the
// Stripe helpers mocked above are on this path.
// ---------------------------------------------------------------------------
const P75_TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const P75_SCHOOL = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const P75_PAYER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const P75_GRANTS: ProviderOperationGrantTable = {
  'finance.tokenize.start': ['finance'],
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
  return `f4f4f4f4-f4f4-4f4f-8f4f-${p75Seq.toString(16).padStart(12, 'f')}`;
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
      // TOKENIZE moves no money: its decision carries no currency.
      currency: operation === 'TOKENIZE' ? null : 'KES',
      evidence_digest: 'fixture',
      valid_from: new Date('2026-01-01T00:00:00Z'),
      valid_to: new Date('2099-01-01T00:00:00Z'),
      revoked_at: null,
    });
  }
  const fixture = new FixtureProvider();
  const encryption = {
    encrypt: (v: string) => `ciphertext:${Buffer.from(v).toString('base64')}`,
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

const p75TokenDto = (intent_id = p75Uuid()) => ({
  intent_id,
  organization_id: P75_SCHOOL,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
  payer_id: P75_PAYER,
});

/** The effect's recorded path, asserting every step is a declared transition. */
function p75Path(
  db: ProviderOperationFakePrisma,
  effectId: string,
): OperationState[] {
  const declared = Object.keys(OPERATION_STATE_MACHINES.TOKENIZE);
  const rows = db.operation_effect_transitions.rows
    .filter((r) => r.effect_ref === effectId)
    .sort((a, b) => (a.sequence as number) - (b.sequence as number));
  let previous: OperationState | null = null;
  for (const row of rows) {
    const to = row.to_state as OperationState;
    expect(declared).toContain(to);
    expect(row.from_state ?? null).toBe(previous);
    if (previous !== null)
      expect(canTransition('TOKENIZE', previous, to)).toBe(true);
    previous = to;
  }
  return rows.map((r) => r.to_state as OperationState);
}

const p75Serialize = (value: unknown): string =>
  JSON.stringify(value, (_k, v: unknown) =>
    typeof v === 'bigint' ? v.toString() : v,
  ) ?? '';

describe('stripe-intent-initiation', () => {
  it('card tokenization advances only through declared states, keeps identity after response loss and stores no card data', async () => {
    // 1. A valid tokenization advances only through declared states and
    //    returns only the provider-hosted entry reference to the client.
    const ok = p75Setup(['TOKENIZE']);
    ok.fixture.setScript({ TOKENIZE: 'SUCCEEDED' });
    const view = await ok.service.startTokenization(P75_ACTOR, p75TokenDto());
    expect(view.state).toBe('SUCCEEDED');
    expect(view.hosted_entry_ref).toMatch(/^fixture-hosted-/);
    expect(view.amount_minor).toBeNull();
    expect(p75Serialize(view)).not.toContain('fixture-tok-');
    expect(p75Path(ok.db, view.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'SUCCEEDED',
    ]);

    // 2. The provider response is lost after send: one intent, one effect,
    //    no resend, and reconciliation by query binds exactly one token.
    const lost = p75Setup(['TOKENIZE']);
    lost.fixture.setScript({ TOKENIZE: 'TIMEOUT_AFTER_SEND' });
    const dto = p75TokenDto();
    const first = await lost.service.startTokenization(P75_ACTOR, dto);
    expect(first.state).toBe('INDETERMINATE');
    for (let i = 0; i < 10; i += 1) {
      const again = await lost.service.startTokenization(P75_ACTOR, dto);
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
    expect(lost.fixture.dispatchCount('TOKENIZE')).toBe(1);
    expect(lost.db.operation_intents.rows).toHaveLength(1);
    expect(lost.db.operation_effects.rows).toHaveLength(1);
    expect(lost.db.payment_methods_tokens.rows).toHaveLength(1);
    expect(p75Path(lost.db, first.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'INDETERMINATE',
      'SUCCEEDED',
    ]);

    // 3. No card data is stored: only the encrypted opaque token, its digest
    //    and a masked brand/last4, bound to tenant, school and payer.
    for (const db of [ok.db, lost.db]) {
      const [token] = db.payment_methods_tokens.rows;
      expect(token).toMatchObject({
        tenant_id: P75_TENANT,
        organization_id: P75_SCHOOL,
        payer_id: P75_PAYER,
        provider: 'fixture',
        brand_last4_masked: 'Fixture ****4242',
      });
      expect(String(token.provider_token_ciphertext)).toMatch(/^ciphertext:/);
      expect(String(token.provider_token_ciphertext)).not.toContain(
        'fixture-tok-',
      );
      expect(token.provider_token_digest).toMatch(/^[0-9a-f]{64}$/);
      for (const row of db.allRows()) {
        expect(hasForbiddenCardField(row)).toBe(false);
        // Random hex/base64 token material is excluded: a long digit run in a
        // digest is not card data and would make the scan nondeterministic.
        const {
          provider_token_digest: _d,
          provider_token_ciphertext: _c,
          ...plain
        } = row;
        expect(containsCardNumberDeep(JSON.parse(p75Serialize(plain)))).toBe(
          false,
        );
      }
    }

    // 4. Proving collection or refund never admits tokenization.
    const collectionOnly = p75Setup(['COLLECTION', 'REFUND']);
    await expect(
      collectionOnly.service.startTokenization(P75_ACTOR, p75TokenDto()),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
    expect(collectionOnly.fixture.calls).toHaveLength(0);
    expect(collectionOnly.db.operation_intents.rows).toHaveLength(0);
    expect(collectionOnly.db.payment_methods_tokens.rows).toHaveLength(0);
  });
});
