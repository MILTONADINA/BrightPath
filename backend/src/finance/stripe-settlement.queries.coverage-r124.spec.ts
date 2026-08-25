import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ApplyStripeFinancialEffectDto,
  ReconcileStripeSubscriptionDto,
  ReserveStripeSubscriptionDto,
  StripeFinancialEffectType,
  StripeFinancialPaymentDomain,
  StripeSubscriptionSourceStatus,
  StripeSubscriptionTargetStatus,
} from './dto/stripe-settlement.dto';
import {
  applyStripeFinancialEffectInTransaction,
  reconcileStripeSubscriptionInTransaction,
  reserveStripeSubscriptionInTransaction,
} from './stripe-settlement.queries';

const TENANT = '22222222-2222-4222-8222-222222222222';
const INVOICE = '11111111-1111-4111-8111-111111111111';
const PAYMENT = '33333333-3333-4333-8333-333333333333';
const ROW = '44444444-4444-4444-8444-444444444444';

function queuedTx(results: unknown[]) {
  let cursor = 0;
  const raw = jest.fn().mockImplementation(() => {
    if (cursor >= results.length) {
      throw new Error(`Unexpected query ${cursor + 1}`);
    }
    return Promise.resolve(results[cursor++]);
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
  };
}

function effectDto(
  overrides: Partial<ApplyStripeFinancialEffectDto> = {},
): ApplyStripeFinancialEffectDto {
  return {
    payment_domain: StripeFinancialPaymentDomain.FEE,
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
    event_id: `v1:${TENANT}:fee:${PAYMENT}:${kind}:${effectId}`,
    payload,
  };
}

const feeContext = (overrides: Record<string, unknown> = {}) => [
  {
    invoice_id: null,
    status: 'completed',
    amount: '500.00',
    metadata: {},
    ...overrides,
  },
];

const subscriptionContext = (overrides: Record<string, unknown> = {}) => [
  {
    invoice_id: INVOICE,
    status: 'completed',
    amount: '500.00',
    currency: 'USD',
    ...overrides,
  },
];

describe('stripe settlement defensive transaction contracts (R124 coverage)', () => {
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
        [{ total_amount: '500', currency: 'USD', status: 'open' }],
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
        [{ total_amount: '500.00', currency: 'US', status: 'open' }],
      ]);
      await expect(
        reserveStripeSubscriptionInTransaction(
          invalidCurrency.tx,
          reservationDto(),
        ),
      ).rejects.toThrow('invalid ledger currency');

      const mixedCurrency = queuedTx([
        [{ total_amount: '500.00', currency: 'USD', status: 'open' }],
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
        [{ total_amount: '500.00', currency: 'USD', status: 'open' }],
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
        [{ total_amount: '500.00', currency: 'USD', status: 'open' }],
        [{ present: false }],
        [{ amount: '0.00' }],
        [{ id: 'a' }, { id: 'b' }],
      ]);
      await expect(
        reserveStripeSubscriptionInTransaction(competing.tx, reservationDto()),
      ).rejects.toThrow('competing reservations');

      const missingReference = queuedTx([
        [{ total_amount: '500.00', currency: 'USD', status: 'open' }],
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

    it('updates an unlinked payment without fabricating invoice state', async () => {
      const fake = queuedTx([
        [{ id: PAYMENT, invoice_id: null }],
        [{ id: PAYMENT }],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(fake.tx, reconcileDto()),
      ).resolves.toEqual({
        applied: true,
        payment_status: 'completed',
        invoice_status: null,
      });
    });

    it('fails closed for a missing linked invoice, a lost payment lock, or currency drift', async () => {
      const missingInvoice = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE }],
        [],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          missingInvoice.tx,
          reconcileDto(),
        ),
      ).rejects.toThrow('linked Stripe subscription invoice was not found');

      const lostLock = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
        [],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(lostLock.tx, reconcileDto()),
      ).resolves.toEqual({ applied: false });

      const currencyDrift = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
        [{ currency: 'KES' }],
      ]);
      await expect(
        reconcileStripeSubscriptionInTransaction(
          currencyDrift.tx,
          reconcileDto(),
        ),
      ).rejects.toThrow('Stripe subscription currency mismatch');
    });

    it('applies a non-completion status without touching invoice coverage', async () => {
      const fake = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
        [{ currency: 'USD' }],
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
        [{ id: PAYMENT, invoice_id: INVOICE }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
        [{ currency: 'USD' }],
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
        [{ id: PAYMENT, invoice_id: INVOICE }],
        [
          {
            total_amount: '500.00',
            currency: 'USD',
            status: 'partial',
            line_items: [],
          },
        ],
        [{ currency: 'USD' }],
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
      ).rejects.toThrow('Stripe effect exceeds invoice paid amount');
    });

    it('fails closed when linked subscription invoice state is missing or currency-incoherent', async () => {
      const dto = effectDto({
        payment_domain: StripeFinancialPaymentDomain.SUBSCRIPTION,
      });
      const aggregate = storedEffect('refund_aggregate', 'charge_refunds', {
        payment_domain: 'subscription',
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
      ).rejects.toThrow('Stripe subscription currency mismatch');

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

    it('refuses a non-durable new effect ledger row', async () => {
      const fake = queuedTx([feeContext(), [], []]);
      await expect(
        applyStripeFinancialEffectInTransaction(fake.tx, effectDto()),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(fake.consumed()).toBe(3);
    });
  });
});
