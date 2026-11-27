import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createManualPayment } from './manual-payment-create.helper';

const TENANT = '22222222-2222-4222-8222-222222222222';
const STUDENT = '11111111-1111-4111-8111-111111111111';
const INVOICE = '33333333-3333-4333-8333-333333333333';
const ORGANIZATION = '44444444-4444-4444-8444-444444444444';

function payment(overrides: Record<string, unknown> = {}) {
  return {
    id: '55555555-5555-4555-8555-555555555555',
    tenant_id: TENANT,
    receipt_number: 'RCP-ORIGINAL',
    student_id: STUDENT,
    invoice_id: INVOICE,
    guardian_id: null,
    amount: new Prisma.Decimal('100.00'),
    currency: 'NGN',
    payment_method: 'cash',
    payment_reference: 'MANUAL-STABLE-1',
    phone_number: null,
    payment_date: new Date('2026-08-25T00:00:00.000Z'),
    processed_by: null,
    status: 'completed',
    notes: null,
    metadata: null,
    organization_id: ORGANIZATION,
    deleted_at: null,
    created_at: new Date('2026-08-25T01:00:00.000Z'),
    updated_at: new Date('2026-08-25T01:00:00.000Z'),
    ...overrides,
  };
}

function request(overrides: Record<string, unknown> = {}) {
  return {
    receipt_number: 'RCP-REGENERATED-ON-RETRY',
    student_id: STUDENT,
    invoice_id: INVOICE,
    amount: '100.00',
    payment_method: 'cash',
    payment_reference: 'MANUAL-STABLE-1',
    payment_date: new Date('2026-08-25T00:00:00.000Z'),
    status: 'completed',
    organization_id: ORGANIZATION,
    ...overrides,
  } as Prisma.paymentsUncheckedCreateInput;
}

function harness(existing: ReturnType<typeof payment> | null) {
  const events: string[] = [];
  const tx = {
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $queryRaw: jest.fn(async (query: { strings: readonly string[] }) => {
      const sql = query.strings.join(' ');
      if (
        sql.includes('locked_payment AS MATERIALIZED') ||
        sql.includes('locked_invoice AS MATERIALIZED')
      ) {
        events.push('relation-lock');
        return sql.includes('locked_payment AS MATERIALIZED')
          ? [{ payments: 1n }]
          : [{ invoices: 1n }];
      }
      if (sql.includes('pg_advisory_xact_lock')) {
        events.push('reference-lock');
        return [{ pg_advisory_xact_lock: null }];
      }
      events.push('relation-proof');
      return [
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ];
    }),
    payments: {
      findFirst: jest.fn(async (args?: { select?: { id?: boolean } }) => {
        events.push(args?.select?.id ? 'authorized-read' : 'reference-read');
        if (args?.select?.id && existing?.deleted_at) return null;
        return existing;
      }),
      create: jest.fn(async ({ data }: { data: object }) => {
        events.push('payment-create');
        return data;
      }),
    },
    invoices: {
      findFirst: jest.fn(async () => {
        events.push('invoice-identity-read');
        return {
          currency: 'NGN',
          organization_id: ORGANIZATION,
          status: 'paid',
          amount_paid: new Prisma.Decimal('100.00'),
          total_amount: new Prisma.Decimal('100.00'),
          deleted_at: new Date('2026-08-26T00:00:00.000Z'),
        };
      }),
      updateMany: jest.fn(),
    },
    tenants: { findUnique: jest.fn() },
    idempotency_keys: {
      create: jest.fn(async () => {
        events.push('invoice-arbiter');
        return {};
      }),
      deleteMany: jest.fn(),
    },
  };
  const prisma = {
    $transaction: jest.fn((work) => work(tx)),
  } as unknown as Parameters<typeof createManualPayment>[0];
  return { prisma, tx, events };
}

describe('manual payment stable-reference replay', () => {
  it.each([
    ['fully settled', 'paid', '100.00'],
    ['partly settled after intervening money', 'partial', '80.00'],
  ])(
    'returns the exact row before mutable payability when the invoice is %s',
    async (_caseName, status, amountPaid) => {
      const existing = payment();
      const { prisma, tx, events } = harness(existing);
      tx.invoices.findFirst.mockImplementationOnce(async () => {
        events.push('invoice-identity-read');
        return {
          currency: 'NGN',
          organization_id: ORGANIZATION,
          status,
          amount_paid: new Prisma.Decimal(amountPaid),
          total_amount: new Prisma.Decimal('100.00'),
          deleted_at: null,
        };
      });

      await expect(
        createManualPayment(prisma, TENANT, 'user-1', request()),
      ).resolves.toEqual({ payment: existing, created: false });

      expect(events).toEqual([
        'reference-lock',
        'reference-read',
        'relation-lock',
        'relation-proof',
        'authorized-read',
        'invoice-identity-read',
      ]);
      expect(tx.invoices.findFirst).toHaveBeenCalledWith({
        where: { id: INVOICE, tenant_id: TENANT },
        select: { currency: true, organization_id: true },
      });
      expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
      expect(tx.payments.create).not.toHaveBeenCalled();
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    },
  );

  it('rejects a soft-deleted reference instead of replaying or checking headroom', async () => {
    const { prisma, tx, events } = harness(
      payment({ deleted_at: new Date('2026-08-26T00:00:00.000Z') }),
    );

    await expect(
      createManualPayment(prisma, TENANT, 'user-1', request()),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(events).toEqual([
      'reference-lock',
      'reference-read',
      'relation-lock',
      'relation-proof',
      'authorized-read',
    ]);
    expect(tx.invoices.findFirst).not.toHaveBeenCalled();
    expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
    expect(tx.payments.create).not.toHaveBeenCalled();
  });

  it.each([
    ['amount', request({ amount: '99.99' })],
    [
      'organization',
      request({ organization_id: '66666666-6666-4666-8666-666666666666' }),
    ],
    ['phone', request({ phone_number: '+254700000001' })],
    ['notes', request({ notes: 'Changed retry note' })],
  ])(
    'conflicts on changed %s after exact relation proof and before payability',
    async (_field, changed) => {
      const { prisma, tx, events } = harness(payment());

      await expect(
        createManualPayment(prisma, TENANT, 'user-1', changed),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(events).toEqual([
        'reference-lock',
        'reference-read',
        'relation-lock',
        'relation-proof',
        'authorized-read',
      ]);
      expect(tx.invoices.findFirst).not.toHaveBeenCalled();
      expect(tx.payments.create).not.toHaveBeenCalled();
    },
  );

  it('does not reinterpret an unlinked historical replay after tenant currency changes', async () => {
    const existing = payment({
      invoice_id: null,
      currency: 'USD',
      organization_id: null,
    });
    const { prisma, tx } = harness(existing);
    tx.tenants.findUnique.mockResolvedValue({ currency: 'GHS' });

    await expect(
      createManualPayment(
        prisma,
        TENANT,
        'user-1',
        request({ invoice_id: undefined, organization_id: undefined }),
      ),
    ).resolves.toEqual({ payment: existing, created: false });

    expect(tx.tenants.findUnique).not.toHaveBeenCalled();
    expect(tx.invoices.findFirst).not.toHaveBeenCalled();
    expect(tx.payments.create).not.toHaveBeenCalled();
  });

  it('claims the invoice arbiter when omitted status will default to completed', async () => {
    const { prisma, tx, events } = harness(null);
    tx.invoices.findFirst.mockImplementationOnce(async () => {
      events.push('payability-read');
      return null;
    });

    await expect(
      createManualPayment(
        prisma,
        TENANT,
        'user-1',
        request({ payment_reference: undefined, status: undefined }),
      ),
    ).rejects.toThrow(/invoice/i);

    expect(events).toEqual([
      'invoice-arbiter',
      'relation-lock',
      'relation-proof',
      'payability-read',
    ]);
    expect(tx.payments.create).not.toHaveBeenCalled();
  });
});
