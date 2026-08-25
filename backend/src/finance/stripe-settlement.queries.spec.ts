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

// PENDING-MIGRATION-COVERAGE: stripe_financial_effects @ 20260814120000_atomic_stripe_financial_lifecycle.sql

const TENANT = '22222222-2222-4222-8222-222222222222';
const INVOICE = '11111111-1111-4111-8111-111111111111';
const PAYMENT = '33333333-3333-4333-8333-333333333333';

function queuedTx(results: unknown[]) {
  let cursor = 0;
  const raw = jest
    .fn()
    .mockImplementation(() => Promise.resolve(results[cursor++]));
  return {
    tx: { $queryRaw: raw } as unknown as Prisma.TransactionClient,
    raw,
    consumed: () => cursor,
  };
}

function queryText(raw: jest.Mock): string {
  return raw.mock.calls
    .map(([query]) => (query as Prisma.Sql).strings.join('?'))
    .join('\n');
}

function reservationDto(): ReserveStripeSubscriptionDto {
  return { invoice_id: INVOICE, tenant_id: TENANT };
}

function reconcileDto(): ReconcileStripeSubscriptionDto {
  return {
    tenant_id: TENANT,
    payment_reference: 'pi_exact_1',
    from_status: StripeSubscriptionSourceStatus.PENDING,
    status: StripeSubscriptionTargetStatus.COMPLETED,
  };
}

function effectDto(
  overrides: Partial<ApplyStripeFinancialEffectDto> = {},
): ApplyStripeFinancialEffectDto {
  return {
    payment_domain: StripeFinancialPaymentDomain.FEE,
    payment_id: PAYMENT,
    tenant_id: TENANT,
    event_id: 'evt_exact_1',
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

function aggregatePayload(active = '0.00') {
  return {
    version: 1,
    tenant_id: TENANT,
    payment_domain: 'fee',
    payment_id: PAYMENT,
    effect_type: 'refund_aggregate',
    effect_id: 'charge_refunds',
    active_amount: active,
    original_amount: '500.00',
    state: active === '0.00' ? 'none' : 'active',
    provider_status: 'succeeded',
    failure_reason: null,
    last_event_id: 'evt_prior',
  };
}

describe('Stripe applied-schema transaction queries [PENDING MIGRATION — NOT DEPLOYED: stripe_financial_effects]', () => {
  it('reserves the exact outstanding Decimal under an invoice row lock', async () => {
    const fake = queuedTx([
      [{ total_amount: '99999999.99', currency: 'usd', status: 'open' }],
      [{ present: false }],
      [{ amount: '0.01' }],
      [],
      [
        {
          id: PAYMENT,
          payment_reference: `stripe-reservation:${PAYMENT}`,
          payment_method: 'card',
          amount: '99999999.98',
          currency: 'USD',
        },
      ],
    ]);

    await expect(
      reserveStripeSubscriptionInTransaction(fake.tx, reservationDto()),
    ).resolves.toEqual({
      outcome: 'reserved',
      payment_id: PAYMENT,
      payment_reference: `stripe-reservation:${PAYMENT}`,
      reservation_key: PAYMENT,
      amount: '99999999.98',
      currency: 'USD',
    });
    expect(queryText(fake.raw)).toContain('FOR UPDATE');
    expect(queryText(fake.raw)).toContain('payment.tenant_id =');
    expect(queryText(fake.raw)).not.toContain('updated_at\n    )');
  });

  it.each([
    ['resume', `stripe-reservation:${PAYMENT}`, 'resume', PAYMENT],
    ['recover', 'pi_existing_1', 'recover', undefined],
    ['other provider', 'mobile-reference', 'in_progress', undefined],
  ])(
    'preserves a pending %s collection without creating a second effect',
    async (label, reference, outcome, reservationKey) => {
      const fake = queuedTx([
        [{ total_amount: '500.00', currency: 'USD', status: 'open' }],
        [{ present: false }],
        [{ amount: '0.00' }],
        [
          {
            id: PAYMENT,
            payment_reference: reference,
            payment_method: label === 'other provider' ? 'mpesa' : 'card',
            amount: '500.00',
            currency: 'USD',
          },
        ],
      ]);
      const result = await reserveStripeSubscriptionInTransaction(
        fake.tx,
        reservationDto(),
      );
      expect(result.outcome).toBe(outcome);
      if (reservationKey) {
        expect(result).toMatchObject({ reservation_key: reservationKey });
      }
      expect(fake.consumed()).toBe(4);
    },
  );

  it('repairs underfunded paid state and refuses fully covered collection', async () => {
    const repair = queuedTx([
      [{ total_amount: '500.00', currency: 'USD', status: 'paid' }],
      [{ present: false }],
      [{ amount: '100.00' }],
      [{ id: INVOICE }],
      [],
      [
        {
          id: PAYMENT,
          payment_reference: `stripe-reservation:${PAYMENT}`,
          payment_method: 'card',
          amount: '400.00',
          currency: 'USD',
        },
      ],
    ]);
    await expect(
      reserveStripeSubscriptionInTransaction(repair.tx, reservationDto()),
    ).resolves.toMatchObject({ outcome: 'reserved', amount: '400.00' });
    expect(queryText(repair.raw)).toContain("SET status = 'partial'");

    const covered = queuedTx([
      [{ total_amount: '500.00', currency: 'USD', status: 'open' }],
      [{ present: false }],
      [{ amount: '500.00' }],
      [{ id: INVOICE }],
    ]);
    await expect(
      reserveStripeSubscriptionInTransaction(covered.tx, reservationDto()),
    ).resolves.toEqual({ outcome: 'not_payable' });
  });

  it('claims successful subscription capture and derives paid coverage', async () => {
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
      [{ amount: '100.00' }],
      [{ id: PAYMENT }],
      [{ present: false }],
      [{ amount: '500.00' }],
      [{ id: INVOICE }],
    ]);
    await expect(
      reconcileStripeSubscriptionInTransaction(fake.tx, reconcileDto()),
    ).resolves.toEqual({
      applied: true,
      payment_status: 'completed',
      invoice_status: 'paid',
      completed_coverage: '500.00',
      plan_activated: false,
    });
    expect(queryText(fake.raw)).not.toContain(
      "subscription_payments AS payment\n      SET status = 'completed', processed_at = CURRENT_TIMESTAMP,",
    );
  });

  it('activates only the plan durably tagged on a fully paid checkout invoice', async () => {
    const plan = '44444444-4444-4444-8444-444444444444';
    const fake = queuedTx([
      [{ id: PAYMENT, invoice_id: INVOICE }],
      [
        {
          total_amount: '500.00',
          currency: 'USD',
          status: 'partial',
          line_items: [
            {
              checkout_kind: 'plan_upgrade_v1',
              target_plan_id: plan,
              billing_cycle: 'monthly',
              quoted_amount_cents: 50000,
            },
          ],
        },
      ],
      [{ currency: 'USD' }],
      [{ amount: '0.00' }],
      [{ id: PAYMENT }],
      [{ present: false }],
      [{ amount: '500.00' }],
      [{ id: INVOICE }],
      [{ id: plan }],
      [{ tenant_id: TENANT }],
    ]);

    await expect(
      reconcileStripeSubscriptionInTransaction(fake.tx, reconcileDto()),
    ).resolves.toEqual({
      applied: true,
      payment_status: 'completed',
      invoice_status: 'paid',
      completed_coverage: '500.00',
      plan_activated: true,
    });
    const sql = queryText(fake.raw);
    expect(sql).toContain('FOR SHARE');
    expect(sql).toContain('INSERT INTO public.tenant_subscription');
    expect(fake.raw.mock.calls.at(-1)?.[0].values).toEqual([TENANT, plan]);
  });

  it('marks a late capture refund-required without mutating invoice coverage', async () => {
    const fake = queuedTx([
      [{ id: PAYMENT, invoice_id: INVOICE }],
      [{ total_amount: '500.00', currency: 'USD', status: 'cancelled' }],
      [{ currency: 'USD' }],
      [{ amount: '0.00' }],
      [{ id: PAYMENT }],
    ]);
    await expect(
      reconcileStripeSubscriptionInTransaction(fake.tx, reconcileDto()),
    ).resolves.toMatchObject({
      applied: true,
      payment_status: 'refund_required',
      invoice_status: 'cancelled',
    });
    expect(fake.consumed()).toBe(5);
  });

  it('books fee refund and invoice debit in one exact transaction', async () => {
    const fake = queuedTx([
      [
        {
          invoice_id: INVOICE,
          status: 'completed',
          amount: '500.00',
          metadata: {},
        },
      ],
      [],
      [{ id: '44444444-4444-4444-8444-444444444444' }],
      [{ id: '44444444-4444-4444-8444-444444444444' }],
      [{ amount_paid: '500.00', total_amount: '500.00' }],
      [{ id: INVOICE }],
      [{ id: PAYMENT }],
    ]);
    await expect(
      applyStripeFinancialEffectInTransaction(fake.tx, effectDto()),
    ).resolves.toEqual({
      outcome: 'applied',
      payment_status: 'completed',
      invoice_status: 'partial',
      original_amount: '500.00',
      refunded_amount: '100.00',
      disputed_amount: '0.00',
      effective_reversal: '100.00',
      payment_amount: '400.00',
      invoice_amount_paid: '400.00',
    });
    const sql = queryText(fake.raw);
    expect(sql).toContain('public.webhook_logs');
    expect(sql).not.toContain('stripe_financial_effects');
    expect(sql).not.toContain('balance =');
  });

  it('makes a duplicate refund target delta-zero and preserves invoice money', async () => {
    const fake = queuedTx([
      [
        {
          invoice_id: INVOICE,
          status: 'completed',
          amount: '500.00',
          metadata: { refunded_amount: '100.00' },
        },
      ],
      [
        {
          id: '44444444-4444-4444-8444-444444444444',
          event_id: `v1:${TENANT}:fee:${PAYMENT}:refund_aggregate:charge_refunds`,
          payload: aggregatePayload('100.00'),
        },
      ],
      [{ id: '44444444-4444-4444-8444-444444444444' }],
      [{ amount_paid: '400.00', total_amount: '500.00' }],
      [{ id: PAYMENT }],
    ]);
    await expect(
      applyStripeFinancialEffectInTransaction(fake.tx, effectDto()),
    ).resolves.toMatchObject({
      outcome: 'unchanged',
      invoice_amount_paid: '400.00',
    });
    expect(queryText(fake.raw)).not.toContain('SET amount_paid =');
  });

  it('seeds legacy numeric refund metadata before accepting a retry', async () => {
    const fake = queuedTx([
      [
        {
          invoice_id: INVOICE,
          status: 'completed',
          amount: '500.00',
          metadata: { refunded_amount: 100 },
        },
      ],
      [],
      [{ id: '44444444-4444-4444-8444-444444444444' }],
      [{ id: '44444444-4444-4444-8444-444444444444' }],
      [{ amount_paid: '400.00', total_amount: '500.00' }],
      [{ id: PAYMENT }],
    ]);
    await expect(
      applyStripeFinancialEffectInTransaction(fake.tx, effectDto()),
    ).resolves.toMatchObject({
      outcome: 'unchanged',
      refunded_amount: '100.00',
      invoice_amount_paid: '400.00',
    });
    expect(queryText(fake.raw)).not.toContain('SET amount_paid =');
  });

  it('books a subscription partial refund without desired-only columns', async () => {
    const fake = queuedTx([
      [
        {
          invoice_id: INVOICE,
          status: 'completed',
          amount: '500.00',
          currency: 'USD',
        },
      ],
      [],
      [{ id: '44444444-4444-4444-8444-444444444444' }],
      [{ id: '44444444-4444-4444-8444-444444444444' }],
      [{ id: PAYMENT }],
      [{ total_amount: '500.00', currency: 'USD', status: 'paid' }],
      [{ present: false }],
      [{ amount: '400.00' }],
      [{ id: INVOICE }],
    ]);
    const result = await applyStripeFinancialEffectInTransaction(
      fake.tx,
      effectDto({
        payment_domain: StripeFinancialPaymentDomain.SUBSCRIPTION,
      }),
    );
    expect(result).toEqual({
      outcome: 'applied',
      payment_status: 'completed',
      invoice_status: 'partial',
      original_amount: '500.00',
      refunded_amount: '100.00',
      disputed_amount: '0.00',
      effective_reversal: '100.00',
      payment_amount: '400.00',
      invoice_amount_paid: null,
    });
    const subscriptionUpdate = fake.raw.mock.calls[4][0] as Prisma.Sql;
    expect(subscriptionUpdate.strings.join('?')).not.toContain('updated_at');
  });

  it('books a full fee dispute while preserving the applied status constraint', async () => {
    const fake = queuedTx([
      [
        {
          invoice_id: INVOICE,
          status: 'completed',
          amount: '500.00',
          metadata: {},
        },
      ],
      [],
      [{ id: '44444444-4444-4444-8444-444444444444' }],
      [{ id: '55555555-5555-4555-8555-555555555555' }],
      [{ amount_paid: '500.00', total_amount: '500.00' }],
      [{ id: INVOICE }],
      [{ id: PAYMENT }],
    ]);
    const result = await applyStripeFinancialEffectInTransaction(
      fake.tx,
      effectDto({
        effect_type: StripeFinancialEffectType.DISPUTE,
        effect_id: 'dp_full_1',
        refunded_amount: null,
        dispute_amount: '500.00',
        provider_status: 'lost',
      }),
    );
    expect(result).toMatchObject({
      outcome: 'applied',
      payment_status: 'completed',
      invoice_status: 'pending',
      disputed_amount: '500.00',
      payment_amount: '0.00',
    });
    expect(queryText(fake.raw)).not.toContain("status = 'disputed'");
  });

  it('does not reopen a terminal won dispute from delayed nonterminal evidence', async () => {
    const disputeId = 'dp_exact_1';
    const disputeKey = `v1:${TENANT}:fee:${PAYMENT}:dispute:${disputeId}`;
    const fake = queuedTx([
      [
        {
          invoice_id: INVOICE,
          status: 'completed',
          amount: '500.00',
          metadata: {},
        },
      ],
      [
        {
          id: '44444444-4444-4444-8444-444444444444',
          event_id: `v1:${TENANT}:fee:${PAYMENT}:refund_aggregate:charge_refunds`,
          payload: aggregatePayload(),
        },
        {
          id: '55555555-5555-4555-8555-555555555555',
          event_id: disputeKey,
          payload: {
            ...aggregatePayload(),
            effect_type: 'dispute',
            effect_id: disputeId,
            active_amount: '0.00',
            state: 'reinstated',
            provider_status: 'won',
          },
        },
      ],
      [{ id: '55555555-5555-4555-8555-555555555555' }],
      [{ amount_paid: '500.00', total_amount: '500.00' }],
      [{ id: PAYMENT }],
    ]);
    const result = await applyStripeFinancialEffectInTransaction(
      fake.tx,
      effectDto({
        event_id: 'evt_delayed',
        effect_type: StripeFinancialEffectType.DISPUTE,
        effect_id: disputeId,
        refunded_amount: null,
        dispute_amount: '50.00',
        provider_status: 'under_review',
      }),
    );
    expect(result).toMatchObject({
      outcome: 'unchanged',
      disputed_amount: '0.00',
    });
    expect(fake.raw.mock.calls[2][0].values).toEqual(
      expect.arrayContaining([
        expect.stringContaining('"provider_status":"won"'),
      ]),
    );
  });
});
