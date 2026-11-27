import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ApplyStripeFinancialEffectDto,
  ReconcileStripeSubscriptionDto,
  ReserveStripeSubscriptionDto,
  StripeFinancialEffectType,
  StripeFinancialPaymentDomain,
  StripeProviderSource,
  StripeSubscriptionSourceStatus,
  StripeSubscriptionTargetStatus,
} from './dto/stripe-settlement.dto';
import {
  applyStripeFinancialEffectInTransaction,
  reconcileStripeSubscriptionInTransaction,
  reserveStripeSubscriptionInTransaction,
} from './stripe-settlement.queries';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from './finance-relation-integrity-preflight.helper';

// PENDING-MIGRATION-COVERAGE: stripe_financial_effects @ 20260814120000_atomic_stripe_financial_lifecycle.sql

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

const relationGuard = jest.mocked(lockAndAssertPaymentRelations);

const TENANT = '22222222-2222-4222-8222-222222222222';
const INVOICE = '11111111-1111-4111-8111-111111111111';
const PAYMENT = '33333333-3333-4333-8333-333333333333';
const ORIGINAL_STRIPE_SECRET = process.env.STRIPE_SECRET_KEY;

beforeAll(() => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_backend_settlement_fixture';
});

afterAll(() => {
  if (ORIGINAL_STRIPE_SECRET === undefined)
    delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = ORIGINAL_STRIPE_SECRET;
});
const ROW = '44444444-4444-4444-8444-444444444444';

function queuedTx(
  results: unknown[],
  legacyEffects: unknown[] = [],
  allocationAmount = '500.00',
  feeOptions: {
    ownershipExact?: boolean;
    allocations?: unknown[];
  } = {},
) {
  let cursor = 0;
  const raw = jest.fn().mockImplementation((query: Prisma.Sql) => {
    const sql = query.strings.join(' ');
    if (sql.includes('stripe_financial_effects')) {
      return Promise.resolve(legacyEffects);
    }
    if (sql.includes('locked_metadata_split_payments AS MATERIALIZED')) {
      return Promise.resolve([{ exact: feeOptions.ownershipExact ?? true }]);
    }
    if (
      sql.includes('FROM public.payment_allocations AS allocation') &&
      sql.includes('WHERE allocation.payment_id =') &&
      sql.includes('ORDER BY allocation.id')
    ) {
      return Promise.resolve(
        feeOptions.allocations ?? [
          {
            id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            tenant_id: TENANT,
            invoice_id: INVOICE,
            amount: allocationAmount,
          },
        ],
      );
    }
    if (
      sql.includes("payment.payment_method = 'stripe'") &&
      sql.includes('payment.amount =') &&
      sql.includes('RETURNING payment.id')
    ) {
      return Promise.resolve([{ id: PAYMENT }]);
    }
    if (cursor >= results.length) {
      throw new Error(`Unexpected query ${cursor + 1}`);
    }
    const result = results[cursor++];
    if (
      sql.includes('COALESCE(invoice.amount_paid, 0)') &&
      Array.isArray(result)
    ) {
      return Promise.resolve(
        result.map((row) => ({ currency: 'USD', status: 'paid', ...row })),
      );
    }
    return Promise.resolve(result);
  });
  return {
    tx: { $queryRaw: raw } as unknown as Prisma.TransactionClient,
    raw,
    consumed: () => cursor,
  };
}

function reservationDto(): ReserveStripeSubscriptionDto {
  return { invoice_id: INVOICE, tenant_id: TENANT };
}

function reconcileDto(
  status = StripeSubscriptionTargetStatus.COMPLETED,
): ReconcileStripeSubscriptionDto {
  return {
    tenant_id: TENANT,
    payment_reference: 'pi_r124',
    from_status: StripeSubscriptionSourceStatus.PENDING,
    status,
    provider_amount: '500.00',
    provider_currency: 'USD',
    provider_livemode: false,
    provider_source: 'platform',
  };
}

function effectDto(
  overrides: Partial<ApplyStripeFinancialEffectDto> = {},
): ApplyStripeFinancialEffectDto {
  const paymentDomain =
    overrides.payment_domain ?? StripeFinancialPaymentDomain.FEE;
  return {
    payment_domain: paymentDomain,
    payment_id: PAYMENT,
    tenant_id: TENANT,
    event_id: 'evt_r124',
    effect_type: StripeFinancialEffectType.REFUND,
    effect_id: 'charge_refunds',
    original_amount: '500.00',
    refunded_amount: '100.00',
    dispute_amount: null,
    provider_status: 'succeeded',
    failure_reason: null,
    provider_currency: 'USD',
    provider_livemode: false,
    provider_source:
      paymentDomain === StripeFinancialPaymentDomain.SUBSCRIPTION
        ? StripeProviderSource.PLATFORM
        : StripeProviderSource.TENANT,
    ...overrides,
  };
}

type StoredKind = 'refund_aggregate' | 'refund_failure' | 'dispute';

function storedEffect(
  kind: StoredKind,
  effectId: string,
  overrides: Record<string, unknown> = {},
) {
  const payload = {
    version: 1,
    tenant_id: TENANT,
    payment_domain: 'fee',
    payment_id: PAYMENT,
    provider_currency: 'USD',
    provider_livemode: false,
    provider_source: 'tenant',
    effect_type: kind,
    effect_id: effectId,
    active_amount: '0.00',
    original_amount: '500.00',
    state: kind === 'refund_failure' ? 'failed' : 'none',
    provider_status: 'succeeded',
    failure_reason: null,
    last_event_id: 'evt_prior',
    ...overrides,
  };
  return {
    id: ROW,
    tenant_id: TENANT,
    event_id: `v1:${TENANT}:fee:${PAYMENT}:${kind}:${effectId}`,
    provider: 'brightpath-stripe-finance-v1',
    event_type: `stripe_financial:${kind}`,
    status: 'processed',
    error_message: null,
    payload,
  };
}

function legacyEffect(overrides: Record<string, unknown> = {}) {
  return {
    effect_type: 'refund_aggregate',
    effect_id: 'charge_refunds',
    active_amount: '0.00',
    state: 'none',
    provider_status: 'succeeded',
    failure_reason: null,
    last_event_id: 'evt_prior',
    ...overrides,
  };
}

const feeContext = (overrides: Record<string, unknown> = {}) => [
  {
    invoice_id: INVOICE,
    status: 'completed',
    amount: '500.00',
    currency: 'USD',
    payment_method: 'stripe',
    metadata: { stripe_livemode: false },
    ...overrides,
  },
];

const subscriptionContext = (overrides: Record<string, unknown> = {}) => [
  {
    invoice_id: INVOICE,
    status: 'completed',
    amount: '500.00',
    currency: 'USD',
    payment_method: 'card',
    ...overrides,
  },
];

describe('stripe settlement defensive transaction contracts (R124 coverage) [PENDING MIGRATION — NOT DEPLOYED: stripe_financial_effects]', () => {
  beforeEach(() => {
    relationGuard.mockReset().mockResolvedValue();
  });

  describe('subscription reservation', () => {
    it('refuses terminal invoices before reading payment coverage', async () => {
      for (const status of ['cancelled', 'void', 'refunded']) {
        const fake = queuedTx([
          [{ total_amount: '500.00', currency: 'USD', status }],
        ]);
        await expect(
          reserveStripeSubscriptionInTransaction(fake.tx, reservationDto()),
        ).resolves.toEqual({ outcome: 'not_payable' });
        expect(fake.consumed()).toBe(1);
      }
    });

    it('rejects invalid exact money, currency drift, and mixed currency coverage', async () => {
      const invalidMoney = queuedTx([
        [{ total_amount: '500', currency: 'USD', status: 'pending' }],
        [{ present: false }],
        [{ amount: '0.00' }],
      ]);
      await expect(
        reserveStripeSubscriptionInTransaction(
          invalidMoney.tx,
          reservationDto(),
        ),
      ).rejects.toThrow('subscription invoice total was not exact');

      const invalidCurrency = queuedTx([
        [{ total_amount: '500.00', currency: 'US', status: 'pending' }],
      ]);
      await expect(
        reserveStripeSubscriptionInTransaction(
          invalidCurrency.tx,
          reservationDto(),
        ),
      ).rejects.toThrow('invalid ledger currency');

      const mixedCurrency = queuedTx([
        [{ total_amount: '500.00', currency: 'USD', status: 'pending' }],
        [{ present: true }],
      ]);
      await expect(
        reserveStripeSubscriptionInTransaction(
          mixedCurrency.tx,
          reservationDto(),
        ),
      ).rejects.toThrow('completed payment currency mismatch');
    });

    it('requires every derived invoice and reservation write to be singular', async () => {
      const paidWriteLost = queuedTx([
        [{ total_amount: '500.00', currency: 'USD', status: 'pending' }],
        [{ present: false }],
        [{ amount: '500.00' }],
        [],
      ]);
      await expect(
        reserveStripeSubscriptionInTransaction(
          paidWriteLost.tx,
          reservationDto(),
        ),
      ).rejects.toThrow('subscription invoice paid state was not durable');

      const competing = queuedTx([
        [{ total_amount: '500.00', currency: 'USD', status: 'pending' }],
        [{ present: false }],
        [{ amount: '0.00' }],
        [{ id: 'a' }, { id: 'b' }],
      ]);
      await expect(
        reserveStripeSubscriptionInTransaction(competing.tx, reservationDto()),
      ).rejects.toThrow('competing reservations');

      const missingReference = queuedTx([
        [{ total_amount: '500.00', currency: 'USD', status: 'pending' }],
        [{ present: false }],
        [{ amount: '0.00' }],
        [],
        [
          {
            id: PAYMENT,
            payment_reference: null,
            payment_method: 'card',
            amount: '500.00',
            currency: 'USD',
          },
        ],
      ]);
      await expect(
        reserveStripeSubscriptionInTransaction(
          missingReference.tx,
          reservationDto(),
        ),
      ).rejects.toThrow('reservation was not durable');
    });
  });

  describe('subscription reconciliation', () => {
    it('rejects a non-unique provider reference', async () => {
      const fake = queuedTx([
        [
          { id: PAYMENT, invoice_id: INVOICE },
          { id: ROW, invoice_id: INVOICE },
        ],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(fake.tx, reconcileDto()),
      ).rejects.toThrow('reference is not unique');
    });

    it('quarantines a captured unlinked payment without fabricating invoice state', async () => {
      const fake = queuedTx([
        [{ id: PAYMENT, invoice_id: null, status: 'pending' }],
        [{ currency: 'USD', amount: '500.00' }],
        [{ id: PAYMENT }],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(fake.tx, reconcileDto()),
      ).resolves.toEqual({
        applied: true,
        payment_status: 'refund_required',
        invoice_status: null,
        completed_coverage: '0.00',
        plan_activated: false,
      });
    });

    it('quarantines a missing invoice or provider mismatch and fails a lost payment lock', async () => {
      const missingInvoice = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
        [{ currency: 'USD', amount: '500.00' }],
        [],
        [{ id: PAYMENT }],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          missingInvoice.tx,
          reconcileDto(),
        ),
      ).resolves.toEqual({
        applied: true,
        payment_status: 'refund_required',
        invoice_status: null,
        completed_coverage: '0.00',
        plan_activated: false,
      });

      const lostLock = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
        [],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(lostLock.tx, reconcileDto()),
      ).resolves.toEqual({ applied: false });

      const currencyDrift = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
        [{ currency: 'KES', amount: '500.00' }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
        [{ id: PAYMENT }],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          currencyDrift.tx,
          reconcileDto(),
        ),
      ).resolves.toEqual({
        applied: true,
        payment_status: 'refund_required',
        invoice_status: 'partial',
        completed_coverage: '0.00',
        plan_activated: false,
      });
    });

    it('applies a non-completion status without touching invoice coverage', async () => {
      const fake = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
        [{ currency: 'USD', amount: '500.00' }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
        [{ id: PAYMENT }],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          fake.tx,
          reconcileDto(StripeSubscriptionTargetStatus.CANCELLED),
        ),
      ).resolves.toEqual({
        applied: true,
        payment_status: 'cancelled',
        invoice_status: 'partial',
      });
      expect(fake.consumed()).toBe(4);
    });

    it('does not derive coverage when completion CAS loses or currencies mix', async () => {
      const lostCompletion = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
        [{ currency: 'USD', amount: '500.00' }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
        [{ amount: '0.00' }],
        [],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          lostCompletion.tx,
          reconcileDto(),
        ),
      ).resolves.toEqual({ applied: false });

      const mixedCurrency = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
        [{ currency: 'USD', amount: '500.00' }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
        [{ amount: '0.00' }],
        [{ id: PAYMENT }],
        [{ present: true }],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          mixedCurrency.tx,
          reconcileDto(),
        ),
      ).rejects.toThrow('completed payment currency mismatch');
    });

    it('rejects platform provenance that contradicts the configured Stripe mode', async () => {
      await expect(
        reconcileStripeSubscriptionInTransaction(queuedTx([]).tx, {
          ...reconcileDto(),
          provider_livemode: true,
        }),
      ).rejects.toThrow('platform provenance could not be established');
    });

    it('replays an exact refund-required result without reapplying money', async () => {
      const fake = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'refund_required' }],
        [{ currency: 'USD', amount: '500.00' }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
        [{ amount: '125.00' }],
      ]);

      await expect(
        reconcileStripeSubscriptionInTransaction(fake.tx, reconcileDto()),
      ).resolves.toEqual({
        applied: true,
        payment_status: 'refund_required',
        invoice_status: 'partial',
        completed_coverage: '125.00',
        plan_activated: false,
      });
    });

    it('rejects a refund-required replay that changes the provider decision', async () => {
      const fake = queuedTx([
        [{ id: PAYMENT, invoice_id: null, status: 'refund_required' }],
        [{ currency: 'USD', amount: '500.00' }],
      ]);

      await expect(
        reconcileStripeSubscriptionInTransaction(
          fake.tx,
          reconcileDto(StripeSubscriptionTargetStatus.CANCELLED),
        ),
      ).rejects.toThrow('refund-required replay contradicted provider truth');
    });

    it('fails closed on contradictory completed replay coverage', async () => {
      const mixedCurrency = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'completed' }],
        [{ currency: 'USD', amount: '500.00' }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'paid',
            line_items: [],
          },
        ],
        [{ present: true }],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          mixedCurrency.tx,
          reconcileDto(),
        ),
      ).rejects.toThrow('completed payment currency mismatch');

      const excessCoverage = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'completed' }],
        [{ currency: 'USD', amount: '500.00' }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'paid',
            line_items: [],
          },
        ],
        [{ present: false }],
        [{ amount: '500.01' }],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          excessCoverage.tx,
          reconcileDto(),
        ),
      ).rejects.toThrow('completed replay invoice coverage was contradictory');
    });

    it('returns not-applied when the locked source state changed', async () => {
      const fake = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'cancelled' }],
        [{ currency: 'USD', amount: '500.00' }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
      ]);

      await expect(
        reconcileStripeSubscriptionInTransaction(fake.tx, reconcileDto()),
      ).resolves.toEqual({ applied: false });
    });

    it('updates an exact unlinked non-completion but rejects provider drift', async () => {
      const cancelled = queuedTx([
        [{ id: PAYMENT, invoice_id: null, status: 'pending' }],
        [{ currency: 'USD', amount: '500.00' }],
        [{ id: PAYMENT }],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          cancelled.tx,
          reconcileDto(StripeSubscriptionTargetStatus.CANCELLED),
        ),
      ).resolves.toEqual({
        applied: true,
        payment_status: 'cancelled',
        invoice_status: null,
      });

      const drifted = queuedTx([
        [{ id: PAYMENT, invoice_id: null, status: 'pending' }],
        [{ currency: 'USD', amount: 'not-money' }],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          drifted.tx,
          reconcileDto(StripeSubscriptionTargetStatus.CANCELLED),
        ),
      ).rejects.toThrow('provider amount or currency does not match');
    });

    it('requires a linked invoice and matching provider truth for non-completion', async () => {
      const missingInvoice = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
        [{ currency: 'USD', amount: '500.00' }],
        [],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          missingInvoice.tx,
          reconcileDto(StripeSubscriptionTargetStatus.CANCELLED),
        ),
      ).rejects.toThrow('linked Stripe subscription invoice was not found');

      const mismatch = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
        [{ currency: 'USD', amount: '499.99' }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          mismatch.tx,
          reconcileDto(StripeSubscriptionTargetStatus.CANCELLED),
        ),
      ).rejects.toThrow('provider amount or currency does not match');
    });
  });

  describe('financial effects', () => {
    it('validates effect-specific authoritative fields before any query', async () => {
      const missingRefund = queuedTx([]);
      await expect(
        applyStripeFinancialEffectInTransaction(
          missingRefund.tx,
          effectDto({ refunded_amount: null }),
        ),
      ).rejects.toThrow('authoritative Stripe refunded amount is required');

      const missingDispute = queuedTx([]);
      await expect(
        applyStripeFinancialEffectInTransaction(
          missingDispute.tx,
          effectDto({
            effect_type: StripeFinancialEffectType.DISPUTE,
            effect_id: 'dp_r124',
            refunded_amount: null,
            dispute_amount: null,
          }),
        ),
      ).rejects.toThrow('Stripe dispute target amount is required');

      const badAggregate = queuedTx([]);
      await expect(
        applyStripeFinancialEffectInTransaction(
          badAggregate.tx,
          effectDto({ effect_id: 'refund_r124' }),
        ),
      ).rejects.toThrow('Stripe refund aggregate identity is invalid');
    });

    it('validates locked fee and subscription financial context', async () => {
      await expect(
        applyStripeFinancialEffectInTransaction(queuedTx([[]]).tx, effectDto()),
      ).rejects.toThrow('Stripe fee payment was not found');
      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([feeContext({ status: 'pending' })]).tx,
          effectDto(),
        ),
      ).rejects.toThrow('fee payment is not financially settled');
      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([feeContext({ amount: '400.00' })]).tx,
          effectDto(),
        ),
      ).rejects.toThrow('original amount does not match');

      const subscription = {
        payment_domain: StripeFinancialPaymentDomain.SUBSCRIPTION,
      } as const;
      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([[]]).tx,
          effectDto(subscription),
        ),
      ).rejects.toThrow('Stripe subscription payment was not found');
      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([subscriptionContext({ status: 'pending' })]).tx,
          effectDto(subscription),
        ),
      ).rejects.toThrow('subscription payment is not financially settled');
      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([subscriptionContext({ amount: '501.00' })]).tx,
          effectDto(subscription),
        ),
      ).rejects.toThrow('subscription payment exceeds its Stripe capture');
    });

    it('rejects malformed, mis-keyed, duplicate, and amount-drifted durable effects', async () => {
      const malformed = queuedTx([
        feeContext(),
        [{ id: ROW, event_id: 'bad', payload: null }],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(malformed.tx, effectDto()),
      ).rejects.toThrow('Stripe effect ledger is malformed');

      const invalidIdentity = queuedTx([
        feeContext(),
        [storedEffect('refund_aggregate', 'charge_refunds', { version: 2 })],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(
          invalidIdentity.tx,
          effectDto(),
        ),
      ).rejects.toThrow('Stripe effect ledger identity is malformed');

      const misKeyedRow = storedEffect('refund_aggregate', 'charge_refunds');
      misKeyedRow.event_id = 'v1:wrong-key';
      const misKeyed = queuedTx([feeContext(), [misKeyedRow]]);
      await expect(
        applyStripeFinancialEffectInTransaction(misKeyed.tx, effectDto()),
      ).rejects.toThrow('does not match its durable key');

      const aggregate = storedEffect('refund_aggregate', 'charge_refunds');
      const duplicate = queuedTx([
        feeContext(),
        [aggregate, { ...aggregate, id: 'duplicate' }],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(duplicate.tx, effectDto()),
      ).rejects.toThrow('Stripe effect identity is not unique');

      const originalDrift = queuedTx([
        feeContext(),
        [
          storedEffect('refund_aggregate', 'charge_refunds', {
            original_amount: '400.00',
          }),
        ],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(originalDrift.tx, effectDto()),
      ).rejects.toThrow('original amount changed between deliveries');
    });

    it('caps authoritative refund and dispute targets at the captured amount', async () => {
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds');
      const refund = queuedTx([feeContext(), [aggregate]]);
      await expect(
        applyStripeFinancialEffectInTransaction(
          refund.tx,
          effectDto({ refunded_amount: '500.01' }),
        ),
      ).rejects.toThrow('refunded amount exceeds the payment');

      const dispute = queuedTx([feeContext(), [aggregate]]);
      await expect(
        applyStripeFinancialEffectInTransaction(
          dispute.tx,
          effectDto({
            effect_type: StripeFinancialEffectType.DISPUTE,
            effect_id: 'dp_r124',
            refunded_amount: null,
            dispute_amount: '500.01',
          }),
        ),
      ).rejects.toThrow('dispute exceeds the payment');

      const manualState = {
        stripe_livemode: false,
        stripe_financial_version: 'v1',
        stripe_original_amount: '500.00',
        refunded_amount: '0.00',
        stripe_disputed_amount: '0.00',
        stripe_financial_state: 'partially_refunded',
        manual_refund_version: 'v1',
        manual_refund_representation: 'direct_v1',
        manual_refunded_amount: '400.00',
        manual_refund_allocations: [{ invoice_id: INVOICE, amount: '400.00' }],
      };
      const manualThenProvider = queuedTx(
        [feeContext({ metadata: manualState }), [aggregate]],
        [],
        '100.00',
      );
      await expect(
        applyStripeFinancialEffectInTransaction(
          manualThenProvider.tx,
          effectDto({ refunded_amount: '200.00' }),
        ),
      ).rejects.toThrow('refund and reversal cohort exceeds the payment');

      const activeDispute = storedEffect('dispute', 'dp_active', {
        active_amount: '300.00',
        state: 'withdrawn',
        provider_status: 'under_review',
      });
      const disputeThenRefund = queuedTx(
        [feeContext(), [aggregate, activeDispute]],
        [],
        '200.00',
      );
      await expect(
        applyStripeFinancialEffectInTransaction(
          disputeThenRefund.tx,
          effectDto({ refunded_amount: '300.00' }),
        ),
      ).rejects.toThrow('refund and reversal cohort exceeds the payment');
    });

    it('persists new and repeated refund failures without changing money', async () => {
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds');
      const dto = effectDto({
        effect_type: StripeFinancialEffectType.REFUND_FAILURE,
        effect_id: 're_r124',
        refunded_amount: '0.00',
        provider_status: 'failed',
        failure_reason: 'declined',
      });
      const first = queuedTx([
        feeContext(),
        [aggregate],
        [{ id: ROW }],
        [{ id: 'failure-row' }],
        [{ amount_paid: '500.00', total_amount: '500.00' }],
        [{ id: PAYMENT }],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(first.tx, dto),
      ).resolves.toMatchObject({
        outcome: 'unchanged',
        refunded_amount: '0.00',
      });

      const existingFailure = storedEffect('refund_failure', 're_r124', {
        provider_status: 'pending',
      });
      const repeated = queuedTx([
        feeContext(),
        [aggregate, existingFailure],
        [{ id: ROW }],
        [{ id: existingFailure.id }],
        [{ amount_paid: '500.00', total_amount: '500.00' }],
        [{ id: PAYMENT }],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(repeated.tx, dto),
      ).resolves.toMatchObject({ outcome: 'unchanged' });
    });

    it('updates an existing nonterminal dispute and derives the disputed state', async () => {
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds');
      const dispute = storedEffect('dispute', 'dp_r124', {
        active_amount: '25.00',
        state: 'withdrawn',
        provider_status: 'warning_needs_response',
      });
      const fake = queuedTx([
        feeContext(),
        [aggregate, dispute],
        [{ id: dispute.id }],
        [{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }],
        [{ amount_paid: '475.00', total_amount: '500.00' }],
        [{ id: INVOICE }],
        [{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }],
        [{ id: PAYMENT }],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(
          fake.tx,
          effectDto({
            effect_type: StripeFinancialEffectType.DISPUTE,
            effect_id: 'dp_r124',
            refunded_amount: null,
            dispute_amount: '50.00',
            provider_status: 'under_review',
          }),
        ),
      ).resolves.toMatchObject({
        outcome: 'applied',
        disputed_amount: '50.00',
        payment_status: 'completed',
      });
    });

    it('durably records captured Stripe effects but quarantines relation poison', async () => {
      relationGuard.mockRejectedValueOnce(
        new FinanceRelationIntegrityException('Stripe fee financial effect'),
      );
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds');
      const fake = queuedTx([
        feeContext({ invoice_id: INVOICE }),
        [aggregate],
        [{ id: aggregate.id }],
        [
          {
            allocations: 1n,
            valid_allocations: 1n,
            allocation_invoices: 1n,
            owned_invoices: 1n,
            reversed_invoices: 1n,
            deleted_allocations: 1n,
            direct_targets: 0n,
            exact_direct_targets: 0n,
            metadata_targets: 0n,
            exact_metadata_targets: 0n,
            neutralized_metadata_targets: 0n,
            overpayment_targets: 0n,
            identity_duplicates: 0n,
          },
        ],
        [{ id: PAYMENT }],
      ]);

      await expect(
        applyStripeFinancialEffectInTransaction(fake.tx, effectDto()),
      ).resolves.toMatchObject({
        outcome: 'quarantined',
        payment_status: 'completed',
        invoice_status: null,
        refunded_amount: '100.00',
      });

      expect(fake.consumed()).toBe(5);
      const statements = fake.raw.mock.calls.map(
        ([query]) => query as Prisma.Sql,
      );
      const reversal = statements.at(-2)!;
      expect(reversal.strings.join('?')).toContain('UPDATE public.invoices');
      expect(reversal.strings.join('?')).toContain(
        'DELETE FROM public.payment_allocations',
      );
      const quarantine = statements.at(-1)!;
      expect(quarantine.strings.join('?')).toContain('invoice_id = NULL');
      expect(
        quarantine.values.some(
          (value) =>
            typeof value === 'string' &&
            value.includes('"needs_review":true') &&
            value.includes('"quarantine_kind":"captured_cash"') &&
            value.includes('"original_invoice_id"'),
        ),
      ).toBe(true);
      expect(quarantine.strings.join('?')).toContain(
        "metadata->'quarantined_at'",
      );
    });

    it('fails closed when linked fee invoice state cannot carry the reversal', async () => {
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds');
      const missingInvoice = queuedTx([
        feeContext({ invoice_id: INVOICE }),
        [aggregate],
        [{ id: ROW }],
        [],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(missingInvoice.tx, effectDto()),
      ).rejects.toThrow('linked Stripe fee invoice was not found');

      const insufficientPaid = queuedTx([
        feeContext({ invoice_id: INVOICE }),
        [aggregate],
        [{ id: ROW }],
        [{ amount_paid: '50.00', total_amount: '500.00' }],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(
          insufficientPaid.tx,
          effectDto(),
        ),
      ).rejects.toThrow('Stripe effect exceeded exact fee invoice headroom');
    });

    it('fails closed when linked subscription invoice state is missing or currency-incoherent', async () => {
      const dto = effectDto({
        payment_domain: StripeFinancialPaymentDomain.SUBSCRIPTION,
      });
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds', {
        payment_domain: 'subscription',
        provider_source: 'platform',
      });
      aggregate.event_id = `v1:${TENANT}:subscription:${PAYMENT}:refund_aggregate:charge_refunds`;

      const missingInvoice = queuedTx([
        subscriptionContext(),
        [aggregate],
        [{ id: ROW }],
        [{ id: PAYMENT }],
        [],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(missingInvoice.tx, dto),
      ).rejects.toThrow('linked Stripe subscription invoice was not found');

      const currencyDrift = queuedTx([
        subscriptionContext({ currency: 'KES' }),
        [aggregate],
        [{ id: ROW }],
        [{ id: PAYMENT }],
        [{ total_amount: '500.00', currency: 'USD', status: 'paid' }],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(currencyDrift.tx, dto),
      ).rejects.toThrow(
        'Stripe provider currency does not match the subscription payment',
      );

      const mixedCoverage = queuedTx([
        subscriptionContext(),
        [aggregate],
        [{ id: ROW }],
        [{ id: PAYMENT }],
        [{ total_amount: '500.00', currency: 'USD', status: 'paid' }],
        [{ present: true }],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(mixedCoverage.tx, dto),
      ).rejects.toThrow('completed payment currency mismatch');
    });

    it('rejects malformed provider ownership, currency, and manual-refund context', async () => {
      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([feeContext({ payment_method: 'cash' })]).tx,
          effectDto(),
        ),
      ).rejects.toThrow('fee payment provenance was not exact');

      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([feeContext({ currency: 'usd' })]).tx,
          effectDto(),
        ),
      ).rejects.toThrow('provider currency does not match the fee payment');

      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([
            feeContext({
              metadata: {
                stripe_livemode: false,
                manual_refund_version: 'v1',
                manual_refund_representation: 'unknown',
                manual_refunded_amount: '1.00',
                manual_refund_allocations: [],
              },
            }),
          ]).tx,
          effectDto(),
        ),
      ).rejects.toThrow('manual-refund state was not exact');

      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([feeContext()]).tx,
          effectDto({ provider_currency: 'usd' }),
        ),
      ).rejects.toThrow('provider currency was not canonical');

      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([subscriptionContext({ payment_method: 'stripe' })]).tx,
          effectDto({
            payment_domain: StripeFinancialPaymentDomain.SUBSCRIPTION,
          }),
        ),
      ).rejects.toThrow('subscription payment provenance was not exact');
    });

    it('rejects contradictory current and legacy effect rows before mutation', async () => {
      const contradictory = storedEffect('refund_aggregate', 'charge_refunds', {
        active_amount: '1.00',
        state: 'none',
      });
      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([feeContext(), [contradictory]]).tx,
          effectDto(),
        ),
      ).rejects.toThrow('state contradicts its amount');

      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([feeContext(), []], [legacyEffect({ provider_status: '' })])
            .tx,
          effectDto(),
        ),
      ).rejects.toThrow('Legacy Stripe effect ledger identity is malformed');

      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx(
            [feeContext(), []],
            [legacyEffect({ active_amount: '1.00', state: 'none' })],
          ).tx,
          effectDto(),
        ),
      ).rejects.toThrow('Legacy Stripe effect ledger state is contradictory');

      const duplicate = legacyEffect();
      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([feeContext(), []], [duplicate, duplicate]).tx,
          effectDto(),
        ),
      ).rejects.toThrow('Legacy Stripe effect identity is not unique');
    });

    it('merges a matching legacy predecessor once and propagates unexpected relation failures', async () => {
      relationGuard.mockRejectedValueOnce(new Error('relation lock failed'));
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds');
      const fake = queuedTx([feeContext(), [aggregate]], [legacyEffect()]);

      await expect(
        applyStripeFinancialEffectInTransaction(fake.tx, effectDto()),
      ).rejects.toThrow('relation lock failed');
      expect(fake.consumed()).toBe(2);
    });

    it('rejects an incomplete or overdrawn predecessor cohort', async () => {
      const missingAggregate = queuedTx([
        feeContext({ status: 'refunded' }),
        [],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(
          missingAggregate.tx,
          effectDto(),
        ),
      ).rejects.toThrow('predecessor effect cohort has no refund aggregate');

      const overdrawn = storedEffect('refund_aggregate', 'charge_refunds', {
        active_amount: '500.01',
        state: 'active',
      });
      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([feeContext(), [overdrawn]]).tx,
          effectDto(),
        ),
      ).rejects.toThrow('predecessor effect cohort exceeds');
    });

    it('normalizes legacy terminal fee state before surfacing relation infrastructure errors', async () => {
      relationGuard.mockRejectedValueOnce(new Error('relation service down'));
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds', {
        active_amount: '500.00',
        state: 'active',
      });
      const fake = queuedTx([
        feeContext({ status: 'refunded' }),
        [aggregate],
        [{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }],
      ]);

      await expect(
        applyStripeFinancialEffectInTransaction(fake.tx, effectDto()),
      ).rejects.toThrow('relation service down');
      expect(
        fake.raw.mock.calls.some(([query]) => {
          const sql = (query as Prisma.Sql).strings.join(' ');
          return sql.includes('DELETE FROM public.payment_allocations');
        }),
      ).toBe(true);
      expect(
        fake.raw.mock.calls.some(([query]) => {
          const sql = (query as Prisma.Sql).strings.join(' ');
          return (
            sql.includes('UPDATE public.payments AS payment') &&
            sql.includes("payment.payment_method = 'stripe'")
          );
        }),
      ).toBe(true);
    });

    it('requires an authoritative invoice while normalizing legacy fee state', async () => {
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds', {
        active_amount: '100.00',
        state: 'active',
      });
      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([
            feeContext({ invoice_id: null, status: 'refunded' }),
            [aggregate],
          ]).tx,
          effectDto(),
        ),
      ).rejects.toThrow('Legacy Stripe fee state has no authoritative invoice');
    });

    it('fails closed on inexact invoice ownership and fee allocation identity', async () => {
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds');
      const ownership = queuedTx([feeContext(), [aggregate]], [], '500.00', {
        ownershipExact: false,
      });
      await expect(
        applyStripeFinancialEffectInTransaction(ownership.tx, effectDto()),
      ).rejects.toThrow('allocation ownership was not exact');

      const wrongTenant = queuedTx([feeContext(), [aggregate]], [], '500.00', {
        allocations: [
          {
            id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            tenant_id: '99999999-9999-4999-8999-999999999999',
            invoice_id: INVOICE,
            amount: '500.00',
          },
        ],
      });
      await expect(
        applyStripeFinancialEffectInTransaction(wrongTenant.tx, effectDto()),
      ).rejects.toThrow('fee net allocation was not exact');
    });

    it('deletes no nonexistent allocation while applying a full exact refund', async () => {
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds');
      const fake = queuedTx(
        [
          feeContext(),
          [aggregate],
          [{ id: aggregate.id }],
          [
            {
              amount_paid: '500.00',
              total_amount: '500.00',
              currency: 'USD',
              status: 'paid',
            },
          ],
          [{ id: INVOICE, status: 'pending' }],
          [{ id: PAYMENT }],
        ],
        [],
        '500.00',
        { allocations: [] },
      );

      await expect(
        applyStripeFinancialEffectInTransaction(
          fake.tx,
          effectDto({ refunded_amount: '500.00' }),
        ),
      ).resolves.toMatchObject({
        outcome: 'applied',
        payment_status: 'refunded',
        payment_amount: '0.00',
      });
      expect(
        fake.raw.mock.calls.some(([query]) =>
          (query as Prisma.Sql).strings
            .join(' ')
            .includes('DELETE FROM public.payment_allocations'),
        ),
      ).toBe(false);
    });

    it('rejects subscription predecessor effects that contradict exact remaining money', async () => {
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds', {
        payment_domain: 'subscription',
        provider_source: 'platform',
      });
      aggregate.event_id = `v1:${TENANT}:subscription:${PAYMENT}:refund_aggregate:charge_refunds`;
      await expect(
        applyStripeFinancialEffectInTransaction(
          queuedTx([subscriptionContext({ amount: '400.00' }), [aggregate]]).tx,
          effectDto({
            payment_domain: StripeFinancialPaymentDomain.SUBSCRIPTION,
          }),
        ),
      ).rejects.toThrow('predecessor effects contradict subscription money');
    });

    it('rejects a combined dispute and refund cohort beyond capture', async () => {
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds', {
        active_amount: '300.00',
        state: 'active',
      });
      const fake = queuedTx([
        feeContext(),
        [aggregate],
        [{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }],
        [{ id: 'dispute-row' }],
      ]);

      await expect(
        applyStripeFinancialEffectInTransaction(
          fake.tx,
          effectDto({
            effect_type: StripeFinancialEffectType.DISPUTE,
            effect_id: 'dp_overdrawn',
            refunded_amount: null,
            dispute_amount: '300.00',
          }),
        ),
      ).rejects.toThrow('dispute and reversal cohort exceeds');
    });

    it('quarantines invoice-less mixed reversal state without losing provider truth', async () => {
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds', {
        active_amount: '100.00',
        state: 'active',
      });
      const fake = queuedTx([
        feeContext({ invoice_id: null }),
        [aggregate],
        [{ id: 'dispute-row' }],
        [
          {
            allocations: 0n,
            valid_allocations: 0n,
            allocation_invoices: 0n,
            owned_invoices: 0n,
            reversed_invoices: 0n,
            deleted_allocations: 0n,
            direct_targets: 0n,
            exact_direct_targets: 0n,
            metadata_targets: 0n,
            exact_metadata_targets: 0n,
            neutralized_metadata_targets: 0n,
            overpayment_targets: 0n,
            identity_duplicates: 0n,
          },
        ],
        [{ id: PAYMENT }],
      ]);

      await expect(
        applyStripeFinancialEffectInTransaction(
          fake.tx,
          effectDto({
            effect_type: StripeFinancialEffectType.DISPUTE,
            effect_id: 'dp_mixed',
            refunded_amount: null,
            dispute_amount: '100.00',
            provider_status: 'under_review',
          }),
        ),
      ).resolves.toMatchObject({
        outcome: 'quarantined',
        refunded_amount: '100.00',
        disputed_amount: '100.00',
      });
    });

    it('validates fee and subscription invoice currency at the final locked snapshot', async () => {
      const feeAggregate = storedEffect('refund_aggregate', 'charge_refunds');
      const fee = queuedTx([
        feeContext(),
        [feeAggregate],
        [{ id: feeAggregate.id }],
        [
          {
            amount_paid: '500.00',
            total_amount: '500.00',
            currency: 'KES',
            status: 'paid',
          },
        ],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(fee.tx, effectDto()),
      ).rejects.toThrow('provider currency does not match the fee invoice');

      const subscriptionAggregate = storedEffect(
        'refund_aggregate',
        'charge_refunds',
        {
          payment_domain: 'subscription',
          provider_source: 'platform',
        },
      );
      subscriptionAggregate.event_id = `v1:${TENANT}:subscription:${PAYMENT}:refund_aggregate:charge_refunds`;
      const subscription = queuedTx([
        subscriptionContext(),
        [subscriptionAggregate],
        [{ id: subscriptionAggregate.id }],
        [{ id: PAYMENT }],
        [{ total_amount: '500.00', currency: 'KES', status: 'paid' }],
      ]);
      await expect(
        applyStripeFinancialEffectInTransaction(
          subscription.tx,
          effectDto({
            payment_domain: StripeFinancialPaymentDomain.SUBSCRIPTION,
          }),
        ),
      ).rejects.toThrow('Stripe subscription currency mismatch');
    });

    it('refuses a non-durable new effect ledger row', async () => {
      const fake = queuedTx([feeContext(), [], []]);
      await expect(
        applyStripeFinancialEffectInTransaction(fake.tx, effectDto()),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(fake.consumed()).toBe(3);
    });
  });
});

describe('stripe settlement terminal-fee and reconcile edges', () => {
  beforeEach(() => {
    relationGuard.mockReset().mockResolvedValue();
  });

  it('reports nothing applied when no subscription payment carries the provider reference', async () => {
    const fake = queuedTx([[]]);
    await expect(
      reconcileStripeSubscriptionInTransaction(fake.tx, reconcileDto()),
    ).resolves.toEqual({ applied: false });
    expect(fake.consumed()).toBe(1);
  });

  it('rejects a provider currency that is not a three-letter code', async () => {
    const fake = queuedTx([
      [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
      [{ currency: 'USD', amount: '500.00' }],
      [],
    ]);
    await expect(
      reconcileStripeSubscriptionInTransaction(fake.tx, {
        ...reconcileDto(),
        provider_currency: 'US1',
      }),
    ).rejects.toThrow('invalid ledger currency');
  });

  it('refuses a fully refunded fee whose retained allocation belongs to another tenant', async () => {
    const aggregate = storedEffect('refund_aggregate', 'charge_refunds', {
      active_amount: '500.00',
      state: 'active',
    });
    const fake = queuedTx(
      [feeContext({ status: 'refunded' }), [aggregate]],
      [],
      '500.00',
      {
        allocations: [
          {
            id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            tenant_id: '99999999-9999-4999-8999-999999999999',
            invoice_id: INVOICE,
            amount: '500.00',
          },
        ],
      },
    );
    await expect(
      applyStripeFinancialEffectInTransaction(fake.tx, effectDto()),
    ).rejects.toThrow('Terminal Stripe fee retained an allocation');
  });
});
