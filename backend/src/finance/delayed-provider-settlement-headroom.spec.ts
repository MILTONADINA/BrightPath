import type { Prisma } from '@prisma/client';
import {
  MobileMoneySettlementKind,
  MobileMoneySettlementProvider,
  type MobileMoneySettlementDto,
} from './dto/mobile-money-settlement.dto';
import {
  StripeSubscriptionSourceStatus,
  StripeSubscriptionTargetStatus,
  type ReconcileStripeSubscriptionDto,
} from './dto/stripe-settlement.dto';
import { settleSubscriptionPaymentInTransaction } from './mobile-money-settlement.queries';
import { reconcileStripeSubscriptionInTransaction } from './stripe-settlement.queries';

const TENANT = '22222222-2222-4222-8222-222222222222';
const INVOICE = '11111111-1111-4111-8111-111111111111';
const PAYMENT = '33333333-3333-4333-8333-333333333333';
const PROVIDER_REFERENCE = 'provider_delayed_capture';
const ORIGINAL_STRIPE_SECRET = process.env.STRIPE_SECRET_KEY;

beforeAll(() => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_backend_settlement_fixture';
});

afterAll(() => {
  if (ORIGINAL_STRIPE_SECRET === undefined)
    delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = ORIGINAL_STRIPE_SECRET;
});

function queuedTx(results: unknown[]) {
  let cursor = 0;
  const raw = jest.fn(async () => results[cursor++] ?? []);
  return {
    tx: { $queryRaw: raw } as unknown as Prisma.TransactionClient,
    raw,
  };
}

describe('INV-CONC-034 delayed provider settlement headroom', () => {
  it('quarantines a delayed Stripe 100.00 capture after a manual 20.00 settlement', async () => {
    const fake = queuedTx([
      [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
      [{ currency: 'USD', amount: '100.00' }],
      [
        {
          total_amount: '100.00',
          currency: 'USD',
          status: 'partial',
          line_items: [],
        },
      ],
      [{ amount: '20.00' }],
      [{ id: PAYMENT }],
    ]);
    const dto: ReconcileStripeSubscriptionDto = {
      tenant_id: TENANT,
      payment_reference: 'pi_delayed_capture',
      from_status: StripeSubscriptionSourceStatus.PENDING,
      status: StripeSubscriptionTargetStatus.COMPLETED,
      provider_amount: '100.00',
      provider_currency: 'USD',
      provider_livemode: false,
      provider_source: 'platform',
    };

    await expect(
      reconcileStripeSubscriptionInTransaction(fake.tx, dto),
    ).resolves.toMatchObject({
      applied: true,
      payment_status: 'refund_required',
      completed_coverage: '20.00',
    });
    const sql = fake.raw.mock.calls
      .map(([query]) => (query as Prisma.Sql).strings.join('?'))
      .join('\n');
    expect(sql).toContain("SET status = 'refund_required'");
    expect(sql).not.toContain("SET status = 'completed'");
  });

  it('quarantines a delayed MoMo 100.00 receipt after a manual 20.00 settlement', async () => {
    const fake = queuedTx([
      [
        {
          id: PAYMENT,
          invoice_id: INVOICE,
          status: 'pending',
          amount: '100.00',
          currency: 'USD',
          payment_method: 'mtn',
          payment_reference: PROVIDER_REFERENCE,
        },
      ],
      [
        {
          id: INVOICE,
          status: 'partial',
          total_amount: '100.00',
          currency: 'USD',
        },
      ],
      [{ exact: true }],
      [{ amount: '20.00' }],
      [{ id: PAYMENT }],
    ]);
    const dto: MobileMoneySettlementDto = {
      kind: MobileMoneySettlementKind.SUBSCRIPTION,
      provider: MobileMoneySettlementProvider.MTN,
      payment_id: PAYMENT,
      tenant_id: TENANT,
      provider_reference: PROVIDER_REFERENCE,
      processed_at: '2026-08-25T18:00:00.000Z',
      provider_amount: '100.00',
      provider_currency: 'USD',
    };

    await expect(
      settleSubscriptionPaymentInTransaction(fake.tx, dto),
    ).resolves.toBe('quarantined');
    const sql = fake.raw.mock.calls
      .map(([query]) => (query as Prisma.Sql).strings.join('?'))
      .join('\n');
    expect(sql).toContain("SET status = 'refund_required'");
    expect(sql).not.toContain("SET status = 'completed'");
  });

  it.each(['draft', 'mystery'])(
    'quarantines a delayed Stripe success for an unpayable %s invoice',
    async (status) => {
      const fake = queuedTx([
        [{ id: PAYMENT, invoice_id: INVOICE, status: 'pending' }],
        [{ currency: 'USD', amount: '100.00' }],
        [
          {
            total_amount: '100.00',
            currency: 'USD',
            status,
            line_items: [],
          },
        ],
        [{ amount: '0.00' }],
        [{ id: PAYMENT }],
      ]);
      const dto: ReconcileStripeSubscriptionDto = {
        tenant_id: TENANT,
        payment_reference: `pi_${status}`,
        from_status: StripeSubscriptionSourceStatus.PENDING,
        status: StripeSubscriptionTargetStatus.COMPLETED,
        provider_amount: '100.00',
        provider_currency: 'USD',
        provider_livemode: false,
        provider_source: 'platform',
      };

      await expect(
        reconcileStripeSubscriptionInTransaction(fake.tx, dto),
      ).resolves.toMatchObject({
        applied: true,
        payment_status: 'refund_required',
        invoice_status: status,
      });
      const sql = fake.raw.mock.calls
        .map(([query]) => (query as Prisma.Sql).strings.join('?'))
        .join('\n');
      expect(sql).toContain("SET status = 'refund_required'");
      expect(sql).not.toContain("SET status = 'completed'");
    },
  );

  it.each(['draft', 'mystery'])(
    'quarantines a delayed MoMo success for an unpayable %s invoice',
    async (status) => {
      const fake = queuedTx([
        [
          {
            id: PAYMENT,
            invoice_id: INVOICE,
            status: 'pending',
            amount: '100.00',
            currency: 'USD',
            payment_method: 'mtn',
            payment_reference: PROVIDER_REFERENCE,
          },
        ],
        [
          {
            id: INVOICE,
            status,
            total_amount: '100.00',
            currency: 'USD',
          },
        ],
        [{ exact: true }],
        [{ amount: '0.00' }],
        [{ id: PAYMENT }],
      ]);
      const dto: MobileMoneySettlementDto = {
        kind: MobileMoneySettlementKind.SUBSCRIPTION,
        provider: MobileMoneySettlementProvider.MTN,
        payment_id: PAYMENT,
        tenant_id: TENANT,
        provider_reference: PROVIDER_REFERENCE,
        processed_at: '2026-08-25T18:00:00.000Z',
        provider_amount: '100.00',
        provider_currency: 'USD',
      };

      await expect(
        settleSubscriptionPaymentInTransaction(fake.tx, dto),
      ).resolves.toBe('quarantined');
      const sql = fake.raw.mock.calls
        .map(([query]) => (query as Prisma.Sql).strings.join('?'))
        .join('\n');
      expect(sql).toContain("SET status = 'refund_required'");
      expect(sql).not.toContain("SET status = 'completed'");
    },
  );
});
