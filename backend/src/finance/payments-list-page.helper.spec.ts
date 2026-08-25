import { findPaymentsList } from './payments-list-page.helper';

const row = (id: string, createdAt: string) => ({
  id,
  created_at: new Date(createdAt),
  tenant_id: 'tenant-a',
});

describe('findPaymentsList', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    payments: { findMany: jest.fn(), count: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-a' });
    prisma.payments.count.mockResolvedValue(3);
  });

  it('returns an advancing max-100 page with authoritative completeness metadata', async () => {
    prisma.payments.findMany
      .mockResolvedValueOnce([
        row('p3', '2026-08-03T00:00:00Z'),
        row('p2', '2026-08-02T00:00:00Z'),
        row('p1', '2026-08-01T00:00:00Z'),
      ])
      .mockResolvedValueOnce([row('p1', '2026-08-01T00:00:00Z')]);

    const first = await findPaymentsList(
      prisma as never,
      'user-a',
      { limit: 2, status: 'pending,processing', method: 'mpesa' },
      true,
    );
    expect(first).toMatchObject({
      data: [{ id: 'p3' }, { id: 'p2' }],
      meta: { total: 3, limit: 2, hasMore: true },
    });
    expect(prisma.payments.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-a',
          status: { in: ['pending', 'processing'] },
          payment_method: 'mpesa',
        }),
        take: 3,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    );

    const second = await findPaymentsList(
      prisma as never,
      'user-a',
      { limit: 2, after: first.meta.nextCursor! },
      true,
    );
    expect(second).toMatchObject({
      data: [{ id: 'p1' }],
      meta: { total: 3, limit: 2, hasMore: false, nextCursor: null },
    });
    expect(prisma.payments.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ cursor: { id: 'p1' }, skip: 0, take: 3 }),
    );
  });

  it('returns an honest empty page when the actor has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(
      findPaymentsList(prisma as never, 'user-a', { limit: 100 }, true),
    ).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
    });
    expect(prisma.payments.findMany).not.toHaveBeenCalled();
  });

  it('preserves the legacy direct-service array contract without claiming completeness', async () => {
    prisma.payments.findMany.mockResolvedValue([
      row('p1', '2026-08-01T00:00:00Z'),
    ]);
    await expect(
      findPaymentsList(prisma as never, 'user-a', {}, false),
    ).resolves.toEqual([expect.objectContaining({ id: 'p1' })]);
    expect(prisma.payments.count).not.toHaveBeenCalled();
  });
});
