import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  readLegacyInvoicePage,
  readLegacyPaymentPage,
} from './financial-ledger-read.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const FIRST = '22222222-2222-4222-8222-222222222222';
const SECOND = '33333333-3333-4333-8333-333333333333';
const GENERATION_A = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const GENERATION_B = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

function client(generations: string[], model: 'invoices' | 'payments') {
  const rows = [
    {
      id: FIRST,
      created_at: new Date('2026-01-02T00:00:00Z'),
      total_amount: '10.00',
      amount_paid: '0.00',
    },
    {
      id: SECOND,
      created_at: new Date('2026-01-01T00:00:00Z'),
      total_amount: '10.00',
      amount_paid: '0.00',
    },
  ];
  const delegate = {
    findMany: jest.fn().mockResolvedValue(rows),
    findFirst: jest.fn().mockResolvedValue({ id: SECOND }),
    count: jest.fn().mockResolvedValue(2),
  };
  const tx = {
    $queryRaw: jest.fn().mockImplementation(async (query: Prisma.Sql) =>
      query.text.includes('AS net_allocated')
        ? []
        : [
            {
              generation: generations.shift(),
              poisoned_relation: false,
              poisoned_invoice_relation: false,
            },
          ],
    ),
    invoices: model === 'invoices' ? delegate : undefined,
    payments: model === 'payments' ? delegate : undefined,
  };
  const prisma = {
    $transaction: jest.fn(async (callback) => callback(tx)),
  } as unknown as PrismaService;
  return { prisma, delegate };
}

describe('legacy financial ledger generation-bound pages', () => {
  it('rejects invoice continuation after any cohort generation change', async () => {
    const { prisma, delegate } = client(
      [GENERATION_A, GENERATION_B],
      'invoices',
    );
    const first = await readLegacyInvoicePage(prisma, TENANT, { limit: 1 });

    await expect(
      readLegacyInvoicePage(prisma, TENANT, {
        limit: 1,
        after: first.meta.nextCursor,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(delegate.findMany).toHaveBeenCalledTimes(1);
  });

  it('rejects payment continuation after any cohort generation change', async () => {
    const { prisma, delegate } = client(
      [GENERATION_A, GENERATION_B],
      'payments',
    );
    const first = await readLegacyPaymentPage(prisma, TENANT, { limit: 1 });

    await expect(
      readLegacyPaymentPage(prisma, TENANT, {
        limit: 1,
        after: first.meta.nextCursor,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(delegate.findMany).toHaveBeenCalledTimes(1);
  });
});
