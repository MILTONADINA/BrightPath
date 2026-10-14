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

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

const relationGuard = jest.mocked(lockAndAssertPaymentRelations);

// PENDING-MIGRATION-COVERAGE: stripe_financial_effects @ 20260814120000_atomic_stripe_financial_lifecycle.sql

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

function queuedTx(
  results: unknown[],
  legacyEffects: unknown[] = [],
  allocationAmount = '500.00',
) {
  let cursor = 0;
  const raw = jest.fn().mockImplementation((query: Prisma.Sql) => {
    const sql = query.strings.join(' ');
    if (sql.includes('stripe_financial_effects')) {
      return Promise.resolve(legacyEffects);
    }
    if (sql.includes('locked_metadata_split_payments AS MATERIALIZED')) {
      return Promise.resolve([{ exact: true }]);
    }
    if (
      sql.includes('FROM public.payment_allocations AS allocation') &&
      sql.includes('WHERE allocation.payment_id =') &&
      sql.includes('ORDER BY allocation.id')
    ) {
      return Promise.resolve([
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          tenant_id: TENANT,
          invoice_id: INVOICE,
          amount: allocationAmount,
        },
      ]);
    }
    if (
      sql.includes("payment.payment_method = 'stripe'") &&
      sql.includes('payment.amount =') &&
      sql.includes('RETURNING payment.id')
    ) {
      return Promise.resolve([{ id: PAYMENT }]);
    }
    if (cursor >= results.length) {
      throw new Error(`Unexpected query ${cursor + 1}: ${sql}`);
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

function queryText(raw: jest.Mock): string {
  return raw.mock.calls
    .map(([query]) => (query as Prisma.Sql).strings.join('?'))
    .join('\n');
}

function reservationDto(): ReserveStripeSubscriptionDto {
  return { invoice_id: INVOICE, tenant_id: TENANT };
}

function reconcileDto(
  overrides: Partial<ReconcileStripeSubscriptionDto> = {},
): ReconcileStripeSubscriptionDto {
  return {
    tenant_id: TENANT,
    payment_reference: 'pi_exact_1',
    from_status: StripeSubscriptionSourceStatus.PENDING,
    status: StripeSubscriptionTargetStatus.COMPLETED,
    provider_amount: '400.00',
    provider_currency: 'USD',
    provider_livemode: false,
    provider_source: 'platform',
    ...overrides,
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
    event_id: 'evt_exact_1',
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

function aggregatePayload(active = '0.00') {
  return {
    version: 1,
    tenant_id: TENANT,
    payment_domain: 'fee',
    payment_id: PAYMENT,
    provider_currency: 'USD',
    provider_livemode: false,
    provider_source: 'tenant',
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

function aggregateRow(active = '0.00') {
  return {
    id: '44444444-4444-4444-8444-444444444444',
    tenant_id: TENANT,
    event_id: `v1:${TENANT}:fee:${PAYMENT}:refund_aggregate:charge_refunds`,
    provider: 'brightpath-stripe-finance-v1',
    event_type: 'stripe_financial:refund_aggregate',
    status: 'processed',
    error_message: null,
    payload: aggregatePayload(active),
  };
}

function disputeRow(effectId: string, overrides: Record<string, unknown> = {}) {
  const base = aggregateRow();
  return {
    ...base,
    id: '55555555-5555-4555-8555-555555555555',
    event_id: `v1:${TENANT}:fee:${PAYMENT}:dispute:${effectId}`,
    event_type: 'stripe_financial:dispute',
    payload: {
      ...base.payload,
      effect_type: 'dispute',
      effect_id: effectId,
      ...overrides,
    },
  };
}

function feeContext(overrides: Record<string, unknown> = {}) {
  return {
    invoice_id: INVOICE,
    status: 'completed',
    amount: '500.00',
    currency: 'USD',
    payment_method: 'stripe',
    metadata: { stripe_livemode: false },
    ...overrides,
  };
}

function subscriptionContext(overrides: Record<string, unknown> = {}) {
  return {
    invoice_id: INVOICE,
    status: 'completed',
    amount: '500.00',
    currency: 'USD',
    payment_method: 'card',
    ...overrides,
  };
}

describe('Stripe applied-schema transaction queries [PENDING MIGRATION — NOT DEPLOYED: stripe_financial_effects]', () => {
  beforeEach(() => {
    relationGuard.mockReset().mockResolvedValue();
  });

  it.each(['draft', 'mystery'])(
    'refuses a Stripe reservation for an unpayable %s invoice',
    async (status) => {
      const fake = queuedTx([
        [{ total_amount: '500.00', currency: 'USD', status }],
      ]);

      await expect(
        reserveStripeSubscriptionInTransaction(fake.tx, reservationDto()),
      ).resolves.toEqual({ outcome: 'not_payable' });
      expect(fake.consumed()).toBe(1);
    },
  );

  it('reserves the exact outstanding Decimal under an invoice row lock', async () => {
    const fake = queuedTx([
      [{ total_amount: '99999999.99', currency: 'usd', status: 'pending' }],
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
        [{ total_amount: '500.00', currency: 'USD', status: 'pending' }],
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
      [{ id: INVOICE, status: 'partial' }],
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
      [{ total_amount: '500.00', currency: 'USD', status: 'pending' }],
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
      [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
      [{ currency: 'USD', amount: '400.00' }],
      [
        {
          total_amount: '500.00',
          currency: 'USD',
          status: 'partial',
          line_items: [],
        },
      ],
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

  it('exactly acknowledges a completed subscription capture replay', async () => {
    const fake = queuedTx([
      [{ id: PAYMENT, invoice_id: INVOICE, status: 'completed' }],
      [{ currency: 'USD', amount: '400.00' }],
      [
        {
          total_amount: '500.00',
          currency: 'USD',
          status: 'paid',
          line_items: [],
        },
      ],
      [{ present: false }],
      [{ amount: '500.00' }],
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
    expect(fake.consumed()).toBe(5);
    expect(queryText(fake.raw)).not.toContain(
      "SET status = 'completed', processed_at = CURRENT_TIMESTAMP",
    );
  });

  it('rejects a completed subscription replay with contradictory provider money', async () => {
    const fake = queuedTx([
      [{ id: PAYMENT, invoice_id: INVOICE, status: 'completed' }],
      [{ currency: 'USD', amount: '399.00' }],
      [
        {
          total_amount: '500.00',
          currency: 'USD',
          status: 'paid',
          line_items: [],
        },
      ],
    ]);
    await expect(
      reconcileStripeSubscriptionInTransaction(fake.tx, reconcileDto()),
    ).rejects.toThrow('completed replay contradicted provider truth');
    expect(fake.consumed()).toBe(3);
  });

  it('activates only the plan durably tagged on a fully paid checkout invoice', async () => {
    const plan = '44444444-4444-4444-8444-444444444444';
    const fake = queuedTx([
      [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
      [{ currency: 'USD', amount: '500.00' }],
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
      [{ amount: '0.00' }],
      [{ id: PAYMENT }],
      [{ present: false }],
      [{ amount: '500.00' }],
      [{ id: INVOICE }],
      [{ id: plan }],
      [{ tenant_id: TENANT }],
    ]);

    await expect(
      reconcileStripeSubscriptionInTransaction(
        fake.tx,
        reconcileDto({ provider_amount: '500.00' }),
      ),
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
      [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
      [{ currency: 'USD', amount: '500.00' }],
      [{ total_amount: '500.00', currency: 'USD', status: 'cancelled' }],
      [{ amount: '0.00' }],
      [{ id: PAYMENT }],
    ]);
    await expect(
      reconcileStripeSubscriptionInTransaction(
        fake.tx,
        reconcileDto({ provider_amount: '500.00' }),
      ),
    ).resolves.toMatchObject({
      applied: true,
      payment_status: 'refund_required',
      invoice_status: 'cancelled',
    });
    expect(fake.consumed()).toBe(5);
  });

  it('books fee refund and invoice debit in one exact transaction', async () => {
    const fake = queuedTx([
      [feeContext()],
      [],
      [{ id: '44444444-4444-4444-8444-444444444444' }],
      [{ id: '44444444-4444-4444-8444-444444444444' }],
      [{ amount_paid: '500.00', total_amount: '500.00' }],
      [{ id: INVOICE, status: 'partial' }],
      [{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }],
      [{ id: PAYMENT }],
    ]);
    await expect(
      applyStripeFinancialEffectInTransaction(fake.tx, effectDto()),
    ).resolves.toEqual({
      outcome: 'applied',
      payment_status: 'completed',
      invoice_status: 'partial',
      original_amount: '500.00',
      manual_refunded_amount: '0.00',
      refunded_amount: '100.00',
      disputed_amount: '0.00',
      effective_reversal: '100.00',
      payment_amount: '400.00',
      invoice_amount_paid: '400.00',
    });
    const sql = queryText(fake.raw);
    expect(sql).toContain('public.webhook_logs');
    expect(sql).toContain('stripe_financial_effects');
    expect(sql).toContain('balance =');
  });

  it('makes a duplicate refund target delta-zero and preserves invoice money', async () => {
    const fake = queuedTx(
      [
        [
          feeContext({
            metadata: {
              stripe_livemode: false,
              stripe_financial_version: 'v1',
              stripe_original_amount: '500.00',
              refunded_amount: '100.00',
              stripe_disputed_amount: '0.00',
              stripe_financial_state: 'partially_refunded',
            },
          }),
        ],
        [aggregateRow('100.00')],
        [{ id: '44444444-4444-4444-8444-444444444444' }],
        [{ amount_paid: '400.00', total_amount: '500.00' }],
        [{ id: PAYMENT }],
        [{ id: PAYMENT }],
      ],
      [],
      '400.00',
    );
    await expect(
      applyStripeFinancialEffectInTransaction(fake.tx, effectDto()),
    ).resolves.toMatchObject({
      outcome: 'unchanged',
      invoice_amount_paid: '400.00',
    });
    expect(queryText(fake.raw)).not.toContain('SET amount_paid =');
  });

  it('imports the durable predecessor refund before accepting a retry', async () => {
    const fake = queuedTx(
      [
        [feeContext({ metadata: { stripe_livemode: false } })],
        [],
        [{ id: '44444444-4444-4444-8444-444444444444' }],
        [{ id: '44444444-4444-4444-8444-444444444444' }],
        [{ id: '44444444-4444-4444-8444-444444444444' }],
        [{ amount_paid: '400.00', total_amount: '500.00' }],
        [{ id: PAYMENT }],
      ],
      [
        {
          effect_type: 'refund_aggregate',
          effect_id: 'charge_refunds',
          active_amount: '100.00',
          state: 'active',
          provider_status: 'succeeded',
          failure_reason: null,
          last_event_id: 'evt_legacy',
        },
      ],
    );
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
      [subscriptionContext()],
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
      manual_refunded_amount: '0.00',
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
      [feeContext()],
      [],
      [{ id: '44444444-4444-4444-8444-444444444444' }],
      [{ id: '55555555-5555-4555-8555-555555555555' }],
      [{ amount_paid: '500.00', total_amount: '500.00' }],
      [{ id: INVOICE, status: 'pending' }],
      [{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }],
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
      payment_status: 'disputed',
      invoice_status: 'pending',
      disputed_amount: '500.00',
      payment_amount: '0.00',
    });
    expect(queryText(fake.raw)).toContain('status =');
  });

  it('does not reopen a terminal won dispute from delayed nonterminal evidence', async () => {
    const disputeId = 'dp_exact_1';
    const fake = queuedTx([
      [feeContext()],
      [
        aggregateRow(),
        disputeRow(disputeId, {
          active_amount: '0.00',
          state: 'reinstated',
          provider_status: 'won',
        }),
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
    const persisted = fake.raw.mock.calls.find(([query]) =>
      (query as Prisma.Sql).strings
        .join('?')
        .includes('UPDATE public.webhook_logs'),
    );
    expect((persisted?.[0] as Prisma.Sql).values).toEqual(
      expect.arrayContaining([
        expect.stringContaining('"provider_status":"won"'),
      ]),
    );
  });
});
