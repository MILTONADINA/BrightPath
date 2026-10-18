import type { Prisma } from '@prisma/client';
import { createStripePendingPayment } from './stripe-pending-payment.helper';
import { findRecentPendingPayment } from './pending-payment-idempotency.helper';

jest.mock('./payment-date-guard', () => ({
  currentPaymentDateForWrite: jest
    .fn()
    .mockResolvedValue(new Date('2026-08-26T00:00:00.000Z')),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const INVOICE = '22222222-2222-4222-8222-222222222222';
const PAYMENT = '33333333-3333-4333-8333-333333333333';

const cleanProof = {
  poisoned_invoice_relation: false,
  poisoned_payment_relation: false,
};

function queryText(query: { sql?: string; strings?: readonly string[] }) {
  return query.sql ?? query.strings?.join('?') ?? '';
}

function stripePrisma(poison: 'none' | 'invoice' | 'payment') {
  const events: string[] = [];
  const queryRaw = jest.fn(
    async (query: { sql?: string; strings?: readonly string[] }) => {
      const sql = queryText(query);
      events.push(
        sql.includes('locked_invoice AS MATERIALIZED')
          ? 'lock-invoice'
          : sql.includes('locked_payment AS MATERIALIZED')
            ? 'lock-payment'
            : sql.includes('pg_advisory_xact_lock')
              ? 'lock-tenant'
              : 'prove',
      );
      if (sql.includes('locked_invoice AS MATERIALIZED'))
        return [{ invoices: 1n }];
      if (sql.includes('locked_payment AS MATERIALIZED'))
        return [{ payments: 1n }];
      if (sql.includes('pg_advisory_xact_lock')) return [{ locked: null }];
      if (sql.includes('poisoned_invoice_relation')) {
        if (events.includes('lock-payment')) {
          return [
            { ...cleanProof, poisoned_payment_relation: poison === 'payment' },
          ];
        }
        return [
          { ...cleanProof, poisoned_invoice_relation: poison === 'invoice' },
        ];
      }
      return [];
    },
  );
  const payments = {
    create: jest.fn(async () => {
      events.push('create-payment');
      return { id: PAYMENT };
    }),
  };
  const idempotency_keys = {
    deleteMany: jest.fn(async () => {
      events.push('close-reservation');
      return { count: 1 };
    }),
  };
  const tx = { $queryRaw: queryRaw, payments, idempotency_keys };
  const prisma = {
    $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
  };
  return { prisma, payments, queryRaw, events };
}

const stripeArgs = {
  tenantId: TENANT,
  invoiceId: INVOICE,
  studentId: '44444444-4444-4444-8444-444444444444',
  organizationId: '55555555-5555-4555-8555-555555555555',
  amount: '25.00',
  reference: 'pi_exact_relation',
  currency: 'KES',
  livemode: false,
  reservation: {
    key: 'finance:fee-payment-attempt:tenant:invoice',
    token: '66666666-6666-4666-8666-666666666666',
    tenantId: TENANT,
    requestState: 'indeterminate' as const,
  },
};

describe('provider payment exact-relation transaction boundaries', () => {
  it('proves the invoice before create and the created payment before commit', async () => {
    const fake = stripePrisma('none');

    await expect(
      createStripePendingPayment(fake.prisma as never, stripeArgs),
    ).resolves.toBe(PAYMENT);

    expect(fake.events).toEqual([
      'lock-invoice',
      'prove',
      'create-payment',
      'lock-payment',
      'prove',
      'close-reservation',
    ]);
    expect(fake.queryRaw).toHaveBeenCalledTimes(4);
  });

  it('rejects invoice poison before a provider payment row can be created', async () => {
    const fake = stripePrisma('invoice');

    await expect(
      createStripePendingPayment(fake.prisma as never, stripeArgs),
    ).rejects.toThrow(/relation ownership could not be established/);
    expect(fake.payments.create).not.toHaveBeenCalled();
  });

  it('rejects a poisoned created payment before the transaction can commit', async () => {
    const fake = stripePrisma('payment');

    await expect(
      createStripePendingPayment(fake.prisma as never, stripeArgs),
    ).rejects.toThrow(/relation ownership could not be established/);
    expect(fake.payments.create).toHaveBeenCalledTimes(1);
  });

  it('never publishes a poisoned pending replay as an idempotent success', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ payments: 1n }])
      .mockResolvedValueOnce([
        { ...cleanProof, poisoned_payment_relation: true },
      ]);
    const tx = {
      $queryRaw: queryRaw,
      payments: {
        findFirst: jest.fn().mockResolvedValue({
          id: PAYMENT,
          payment_reference: 'provider-ref',
          currency: 'KES',
        }),
      },
    };
    const prisma = {
      $transaction: (work: (client: typeof tx) => unknown) => work(tx),
    } as unknown as Prisma.TransactionClient;

    await expect(
      findRecentPendingPayment(prisma as never, {
        tenantId: TENANT,
        invoiceId: INVOICE,
        amount: '25.00',
        paymentMethod: 'stripe',
        nowMs: Date.now(),
      }),
    ).rejects.toThrow(/relation ownership could not be established/);
  });
});
