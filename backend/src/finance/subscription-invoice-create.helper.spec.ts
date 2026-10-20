import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { createTenantSubscriptionInvoice } from './subscription-invoice-create.helper';

const tenantId = '11111111-1111-4111-8111-111111111111';
const baseDto = {
  clientRequestId: '22222222-2222-4222-8222-222222222222',
  amount: '100.00',
  description: 'September subscription',
};

function makePrisma(prior: unknown[] = []) {
  const create = jest.fn().mockResolvedValue({ id: 'invoice-1' });
  const queryRaw = jest.fn().mockResolvedValue(prior);
  const executeRaw = jest.fn().mockResolvedValue(1);
  const tx = {
    $queryRaw: queryRaw,
    $executeRaw: executeRaw,
    subscription_invoices: { create },
  };
  const prisma = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $transaction: jest.fn(async (work: (client: typeof tx) => unknown) =>
      work(tx),
    ),
  } as unknown as PrismaService;
  return { prisma, create, queryRaw, executeRaw };
}

describe('createTenantSubscriptionInvoice calendar-day contract', () => {
  it('normalizes an offset timestamp to the tenant-local due day before both DATE writes', async () => {
    const { prisma, create, queryRaw, executeRaw } = makePrisma();

    await createTenantSubscriptionInvoice(
      prisma,
      tenantId,
      { ...baseDto, due_date: '2026-09-01T00:30:00+03:00' },
      Date.parse('2026-08-31T21:30:00.000Z'),
    );

    const sqlOf = (call: unknown[]) =>
      (call[0] as { strings?: string[] }).strings?.join(' ') ?? '';
    expect(
      executeRaw.mock.calls.filter((c) =>
        sqlOf(c).includes('pg_advisory_xact_lock'),
      ),
    ).toHaveLength(1);
    expect(
      queryRaw.mock.calls.filter((c) =>
        sqlOf(c).includes('pg_advisory_xact_lock'),
      ),
    ).toHaveLength(0);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          billing_period_end: new Date('2026-09-01T00:00:00.000Z'),
          due_date: new Date('2026-09-01T00:00:00.000Z'),
        }),
      }),
    );
  });

  it('uses the same canonical day when replaying a legacy timestamp intent', async () => {
    const { prisma, create } = makePrisma([
      {
        id: 'invoice-existing',
        amount: '100.00',
        due_date: new Date('2026-09-01T00:00:00.000Z'),
        line_items: [{ description: baseDto.description }],
      },
    ]);

    await expect(
      createTenantSubscriptionInvoice(
        prisma,
        tenantId,
        { ...baseDto, due_date: '2026-09-01T00:30:00+03:00' },
        Date.parse('2026-08-31T21:30:00.000Z'),
      ),
    ).resolves.toEqual({ invoiceId: 'invoice-existing' });
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects a replay whose canonical calendar day differs', async () => {
    const { prisma, create } = makePrisma([
      {
        id: 'invoice-existing',
        amount: '100.00',
        due_date: new Date('2026-09-01T00:00:00.000Z'),
        line_items: [{ description: baseDto.description }],
      },
    ]);

    await expect(
      createTenantSubscriptionInvoice(
        prisma,
        tenantId,
        { ...baseDto, due_date: '2026-09-02' },
        Date.parse('2026-08-31T21:30:00.000Z'),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(create).not.toHaveBeenCalled();
  });
});
