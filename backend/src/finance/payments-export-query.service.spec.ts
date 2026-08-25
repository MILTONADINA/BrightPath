import { PaymentsExportQueryService } from './payments-export-query.service';

describe('PaymentsExportQueryService', () => {
  const tenantId = '00000000-0000-4000-8000-000000000001';
  const rows = Array.from({ length: 101 }, (_, index) => ({
    id: `payment-${String(index + 1).padStart(3, '0')}`,
    created_at: new Date(
      `2026-08-01T10:${String(index % 60).padStart(2, '0')}:00.000Z`,
    ),
  }));
  const prisma = {
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn() },
    payments: { findMany: jest.fn(), count: jest.fn() },
  };
  const service = new PaymentsExportQueryService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    prisma.payments.findMany.mockReset().mockResolvedValue([]);
    prisma.payments.count.mockResolvedValue(101);
  });

  it('returns an advancing second page containing the tagged row after row 100', async () => {
    prisma.payments.findMany
      .mockResolvedValueOnce(rows)
      .mockResolvedValueOnce([rows[100]]);

    const first = await service.findPage('user-1', {
      limit: 100,
      start_date: '2026-01-01',
      end_date: '2026-12-31',
    });
    const second = await service.findPage('user-1', {
      limit: 100,
      after: first.meta.nextCursor!,
      start_date: '2026-01-01',
      end_date: '2026-12-31',
    });

    expect(first.data).toHaveLength(100);
    expect(first.meta).toMatchObject({ total: 101, limit: 100, hasMore: true });
    expect(prisma.payments.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          created_at: {
            gte: new Date('2025-12-31T21:00:00.000Z'),
            lt: new Date('2026-12-31T21:00:00.000Z'),
          },
        }),
      }),
    );
    expect(second.data).toEqual([rows[100]]);
    expect(second.meta.hasMore).toBe(false);
    expect(prisma.payments.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          deleted_at: null,
        }),
        cursor: { id: rows[100].id },
        skip: 0,
        take: 101,
      }),
    );
  });

  it('preserves a successful empty page', async () => {
    prisma.payments.findMany.mockResolvedValue([]);
    prisma.payments.count.mockResolvedValue(0);

    await expect(service.findPage('user-1', { limit: 100 })).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
    });
  });
});
