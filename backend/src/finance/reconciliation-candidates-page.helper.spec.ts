import type { PrismaService } from '../prisma/prisma.service';
import {
  findUnmatchedPaymentCandidates,
  findUnpaidInvoiceCandidates,
} from './reconciliation-candidates-page.helper';

const row = (id: string) => ({
  id,
  created_at: new Date(`2026-08-${id.padStart(2, '0')}T00:00:00Z`),
});

describe('reconciliation candidate pagination', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    payments: { findMany: jest.fn(), count: jest.fn() },
    invoices: { findMany: jest.fn(), count: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  } as unknown as jest.Mocked<PrismaService>;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.$queryRaw.mockResolvedValue([
      {
        poisoned_invoice_relation: false,
        poisoned_payment_relation: false,
      },
    ]);
    prisma.$transaction.mockImplementation(
      (operation: (tx: unknown) => unknown) => operation(prisma),
    );
  });

  it('returns an advancing unmatched-payment page and authoritative total', async () => {
    prisma.payments.findMany.mockResolvedValue([row('1'), row('2'), row('3')]);
    prisma.payments.count.mockResolvedValue(203);

    const result = await findUnmatchedPaymentCandidates(prisma, 'user-1', {
      limit: 2,
    });

    expect(result).toMatchObject({
      data: [row('1'), row('2')],
      meta: { total: 203, limit: 2, hasMore: true },
    });
    expect(result.meta.nextCursor).toEqual(expect.any(String));
    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          status: 'completed',
          invoice_id: null,
          deleted_at: null,
        }),
        take: 3,
        orderBy: [{ payment_date: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('keeps unpaid invoices inside the authorizing organization scope', async () => {
    prisma.invoices.findMany.mockResolvedValue([row('1')]);
    prisma.invoices.count.mockResolvedValue(1);

    await findUnpaidInvoiceCandidates(
      prisma,
      'user-1',
      { tenantWide: false, organizationIds: ['school-a'] },
      { limit: 100 },
    );

    const where = prisma.invoices.findMany.mock.calls[0][0]?.where;
    expect(where).toMatchObject({
      tenant_id: 'tenant-1',
      deleted_at: null,
      AND: expect.arrayContaining([
        {
          students: {
            is: { organization_id: { in: ['school-a'] } },
          },
        },
      ]),
    });
    expect(prisma.invoices.count).toHaveBeenCalledWith({ where });
  });

  it('preserves legacy arrays and returns an empty page without a tenant', async () => {
    prisma.payments.findMany.mockResolvedValue([row('1')]);
    await expect(
      findUnmatchedPaymentCandidates(prisma, 'user-1'),
    ).resolves.toEqual([row('1')]);

    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(
      findUnpaidInvoiceCandidates(prisma, 'user-1', undefined, { limit: 20 }),
    ).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 20, hasMore: false, nextCursor: null },
    });
  });
});
