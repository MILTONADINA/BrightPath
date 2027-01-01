import { PaymentsExportQueryService } from './payments-export-query.service';
import { toGenerationBoundPage } from './report-generation-cursor.helper';

const generationA = 'a'.repeat(32);
const createdAt = new Date('2026-08-25T12:00:00.000Z');

function cursorFor(id: string): string {
  return toGenerationBoundPage(
    [
      { id: '00000000-0000-4000-8000-000000000999', created_at: createdAt },
      { id, created_at: createdAt },
    ],
    1,
    2,
    generationA,
  ).meta.nextCursor!;
}

describe('PaymentsExportQueryService', () => {
  const tenantId = '00000000-0000-4000-8000-000000000001';
  const rows = Array.from({ length: 101 }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    student_id: '00000000-0000-4000-8000-000000000555',
    tenant_id: tenantId,
    invoice_id: null,
    invoices: null,
    students: {
      id: '00000000-0000-4000-8000-000000000555',
      tenant_id: tenantId,
      first_name: 'Ada',
      last_name: 'Lovelace',
      admission_number: 'A-1',
    },
    created_at: new Date(
      `2026-08-01T10:${String(index % 60).padStart(2, '0')}:00.000Z`,
    ),
  }));
  const prisma = {
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn() },
    payments: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  const service = new PaymentsExportQueryService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    prisma.payments.findMany.mockReset().mockResolvedValue([]);
    prisma.payments.count.mockResolvedValue(101);
    prisma.payments.findFirst.mockResolvedValue({ id: rows[100].id });
    prisma.$queryRaw.mockResolvedValue([{ generation: generationA }]);
    prisma.$transaction.mockImplementation(
      (operation: (tx: typeof prisma) => unknown) => operation(prisma),
    );
  });

  it('strips tenant identity from an exported invoice relation', async () => {
    const listed = {
      ...rows[0],
      invoice_id: '00000000-0000-4000-8000-000000000777',
      invoices: {
        id: '00000000-0000-4000-8000-000000000777',
        invoice_number: 'INV-1',
        student_id: rows[0].student_id,
        tenant_id: tenantId,
      },
    };
    prisma.payments.findMany.mockResolvedValueOnce([listed]);
    prisma.payments.count.mockResolvedValueOnce(1);
    const page = await service.findPage('user-1', {
      limit: 10,
      start_date: '2026-01-01',
      end_date: '2026-12-31',
    });
    expect(page.data[0].invoices).toEqual({
      id: '00000000-0000-4000-8000-000000000777',
      invoice_number: 'INV-1',
    });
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
          payment_date: {
            gte: new Date('2026-01-01T00:00:00.000Z'),
            lt: new Date('2027-01-01T00:00:00.000Z'),
          },
          AND: expect.arrayContaining([
            { students: { is: { tenant_id: tenantId } } },
            {
              OR: [
                { invoice_id: null },
                { invoices: { is: { tenant_id: tenantId } } },
              ],
            },
          ]),
        }),
      }),
    );
    expect(second.data).toEqual([
      {
        ...rows[100],
        students: {
          id: '00000000-0000-4000-8000-000000000555',
          first_name: 'Ada',
          last_name: 'Lovelace',
          admission_number: 'A-1',
        },
      },
    ]);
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
      meta: {
        total: 0,
        limit: 100,
        hasMore: false,
        nextCursor: null,
        generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      },
      pagination: 'LIVE_KEYSET',
    });
  });

  it.each(['missing relation', 'cross-tenant relation'])(
    'fails closed when a beyond-limit export payment has a %s',
    async () => {
      prisma.$queryRaw.mockResolvedValueOnce([
        { generation: generationA, poisoned_invoice_relation: true },
      ]);

      await expect(service.findPage('user-1', { limit: 1 })).rejects.toThrow(
        'Payment invoice relation ownership could not be established',
      );
      expect(prisma.payments.findMany).not.toHaveBeenCalled();
      expect(prisma.payments.count).not.toHaveBeenCalled();
    },
  );

  it('keeps the tenantless empty branch truthful to its generation-bound schema', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });

    await expect(service.findPage('user-1', { limit: 25 })).resolves.toEqual({
      data: [],
      meta: {
        total: 0,
        limit: 25,
        hasMore: false,
        nextCursor: null,
        generation: '00000000000000000000000000000000',
      },
      pagination: 'LIVE_KEYSET',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.payments.findMany).not.toHaveBeenCalled();
  });

  it('rejects malformed cursor IDs before any database lookup', async () => {
    await expect(
      service.findPage('user-1', {
        limit: 100,
        after: cursorFor('not-a-uuid'),
      }),
    ).rejects.toMatchObject({ status: 400 });

    expect(prisma.payments.findFirst).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.payments.findMany).not.toHaveBeenCalled();
  });

  it('rejects an anchor outside the exact tenant, filter, and organization scope', async () => {
    const foreignAnchor = '00000000-0000-4000-8000-000000000777';
    const studentId = '00000000-0000-4000-8000-000000000555';
    const actorScope = {
      tenantWide: false,
      organizationIds: ['00000000-0000-4000-8000-000000000333'],
    };
    prisma.payments.findFirst.mockResolvedValue(null);

    await expect(
      service.findPage(
        'user-1',
        {
          limit: 50,
          after: cursorFor(foreignAnchor),
          student_id: studentId,
          status: 'completed,failed',
          method: 'cash',
        },
        actorScope,
      ),
    ).rejects.toMatchObject({ status: 400 });

    expect(prisma.payments.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: foreignAnchor,
        tenant_id: tenantId,
        deleted_at: null,
        student_id: studentId,
        status: { in: ['completed', 'failed'] },
        payment_method: 'cash',
        AND: expect.any(Array),
      }),
      select: { id: true },
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.payments.findMany).not.toHaveBeenCalled();
  });

  it('rejects a continuation after a status/value generation changes', async () => {
    prisma.payments.findMany.mockResolvedValue(rows);
    const first = await service.findPage('user-1', { limit: 100 });
    prisma.$queryRaw.mockResolvedValueOnce([
      { generation: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' },
    ]);

    await expect(
      service.findPage('user-1', {
        limit: 100,
        after: first.meta.nextCursor!,
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.payments.findMany).toHaveBeenCalledTimes(1);
  });

  it('selects and emits invoice identity while rejecting a cross-student splice', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([
      {
        ...rows[0],
        invoice_id: '00000000-0000-4000-8000-000000000700',
        invoices: {
          id: '00000000-0000-4000-8000-000000000700',
          invoice_number: 'INV-700',
          student_id: '00000000-0000-4000-8000-000000000999',
          tenant_id: tenantId,
        },
      },
    ]);
    prisma.payments.count.mockResolvedValueOnce(1);

    await expect(service.findPage('user-1', { limit: 100 })).rejects.toThrow(
      'Payment invoice relation ownership could not be established',
    );

    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          invoices: {
            select: {
              id: true,
              invoice_number: true,
              student_id: true,
              tenant_id: true,
            },
          },
        }),
      }),
    );
  });

  it.each([
    [
      'student',
      {
        students: {
          id: '00000000-0000-4000-8000-000000000555',
          tenant_id: '00000000-0000-4000-8000-000000000999',
          first_name: 'Poisoned',
          last_name: 'Student',
          admission_number: 'B-1',
        },
      },
    ],
    [
      'invoice tenant',
      {
        invoice_id: '00000000-0000-4000-8000-000000000700',
        invoices: {
          id: '00000000-0000-4000-8000-000000000700',
          invoice_number: 'INV-700',
          student_id: '00000000-0000-4000-8000-000000000555',
          tenant_id: '00000000-0000-4000-8000-000000000999',
        },
      },
    ],
  ])('fails closed on a poisoned export %s relation', async (_name, poison) => {
    prisma.payments.findMany.mockResolvedValueOnce([{ ...rows[0], ...poison }]);
    prisma.payments.count.mockResolvedValueOnce(1);

    await expect(service.findPage('user-1', { limit: 100 })).rejects.toThrow(
      'Payment relation ownership could not be established',
    );
  });
});
