import { findPaymentsList } from './payments-list-page.helper';

const row = (id: string, createdAt: string) => ({
  id,
  created_at: new Date(createdAt),
  tenant_id: 'tenant-a',
  student_id: '00000000-0000-4000-8000-000000000500',
  invoice_id: null,
  invoices: null,
  students: {
    id: '00000000-0000-4000-8000-000000000500',
    tenant_id: 'tenant-a',
    first_name: 'Ada',
    last_name: 'Lovelace',
    admission_number: 'A-1',
  },
});

const generation = 'a'.repeat(32);

describe('findPaymentsList', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    payments: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-a' });
    prisma.payments.count.mockResolvedValue(3);
    prisma.payments.findFirst.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
    });
    prisma.$queryRaw.mockResolvedValue([{ generation }]);
    prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
      work(prisma),
    );
  });

  it('returns an advancing max-100 page with authoritative completeness metadata', async () => {
    prisma.payments.findMany
      .mockResolvedValueOnce([
        row('00000000-0000-4000-8000-000000000003', '2026-08-03T00:00:00Z'),
        row('00000000-0000-4000-8000-000000000002', '2026-08-02T00:00:00Z'),
        row('00000000-0000-4000-8000-000000000001', '2026-08-01T00:00:00Z'),
      ])
      .mockResolvedValueOnce([
        row('00000000-0000-4000-8000-000000000001', '2026-08-01T00:00:00Z'),
      ]);

    const first = await findPaymentsList(prisma as never, 'user-a', {
      limit: 2,
      status: 'pending,processing',
      method: 'mpesa',
    });
    expect(first).toMatchObject({
      data: [
        { id: '00000000-0000-4000-8000-000000000003' },
        { id: '00000000-0000-4000-8000-000000000002' },
      ],
      meta: { total: 3, limit: 2, hasMore: true, generation },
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

    const second = await findPaymentsList(prisma as never, 'user-a', {
      limit: 2,
      after: first.meta.nextCursor!,
    });
    expect(second).toMatchObject({
      data: [{ id: '00000000-0000-4000-8000-000000000001' }],
      meta: {
        total: 3,
        limit: 2,
        hasMore: false,
        nextCursor: null,
        generation,
      },
    });
    expect(prisma.payments.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        cursor: { id: '00000000-0000-4000-8000-000000000001' },
        skip: 0,
        take: 3,
      }),
    );
  });

  it('returns an invoice without its tenant and student keys', async () => {
    const listed = row(
      '00000000-0000-4000-8000-000000000003',
      '2026-08-03T00:00:00Z',
    );
    prisma.payments.findMany.mockResolvedValueOnce([
      {
        ...listed,
        invoice_id: '00000000-0000-4000-8000-000000000777',
        invoices: {
          id: '00000000-0000-4000-8000-000000000777',
          invoice_number: 'INV-1',
          student_id: listed.student_id,
          tenant_id: 'tenant-a',
        },
      },
    ]);
    prisma.payments.count.mockResolvedValue(1);
    const page = await findPaymentsList(prisma as never, 'user-a', {
      limit: 10,
    });
    expect(page.data[0].invoices).toEqual({
      id: '00000000-0000-4000-8000-000000000777',
      invoice_number: 'INV-1',
    });
  });

  it('returns an honest empty page when the actor has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(
      findPaymentsList(prisma as never, 'user-a', { limit: 100 }),
    ).resolves.toEqual({
      data: [],
      meta: {
        total: 0,
        limit: 100,
        hasMore: false,
        nextCursor: null,
        generation: '0'.repeat(32),
      },
      pagination: 'LIVE_KEYSET',
    });
    expect(prisma.payments.findMany).not.toHaveBeenCalled();
  });

  it('returns a canonical page even when the caller omits pagination', async () => {
    prisma.payments.findMany.mockResolvedValue([
      row('00000000-0000-4000-8000-000000000001', '2026-08-01T00:00:00Z'),
    ]);
    await expect(
      findPaymentsList(prisma as never, 'user-a', {}),
    ).resolves.toMatchObject({
      data: [
        expect.objectContaining({
          id: '00000000-0000-4000-8000-000000000001',
        }),
      ],
      meta: { total: 3, limit: 100, generation },
    });
    expect(prisma.payments.count).toHaveBeenCalled();
  });

  it.each(['missing relation', 'cross-tenant relation'])(
    'fails closed when a beyond-limit payment has a %s',
    async () => {
      prisma.$queryRaw.mockResolvedValueOnce([
        { generation, poisoned_invoice_relation: true },
      ]);

      await expect(
        findPaymentsList(prisma as never, 'user-a', { limit: 1 }),
      ).rejects.toThrow(
        'Payment invoice relation ownership could not be established',
      );
      expect(prisma.payments.findMany).not.toHaveBeenCalled();
      expect(prisma.payments.count).not.toHaveBeenCalled();
    },
  );

  it.each([
    [
      'student',
      {
        students: {
          id: '00000000-0000-4000-8000-000000000500',
          tenant_id: 'tenant-b',
          first_name: 'Poisoned',
          last_name: 'Student',
          admission_number: 'B-1',
        },
      },
      'Payment relation ownership could not be established',
    ],
    [
      'invoice',
      {
        invoice_id: '00000000-0000-4000-8000-000000000700',
        invoices: {
          id: '00000000-0000-4000-8000-000000000700',
          tenant_id: 'tenant-b',
          student_id: '00000000-0000-4000-8000-000000000500',
          invoice_number: 'INV-700',
        },
      },
      'Payment relation ownership could not be established',
    ],
  ])(
    'fails closed on a poisoned %s relation',
    async (_relation, poison, error) => {
      prisma.payments.findMany.mockResolvedValueOnce([
        {
          ...row(
            '00000000-0000-4000-8000-000000000001',
            '2026-08-01T00:00:00Z',
          ),
          ...poison,
        },
      ]);

      await expect(
        findPaymentsList(prisma as never, 'user-a', {}),
      ).rejects.toThrow(error);
    },
  );

  it('projects relation tenancy for validation but strips it from the page', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([
      row('00000000-0000-4000-8000-000000000001', '2026-08-01T00:00:00Z'),
    ]);

    const page = await findPaymentsList(prisma as never, 'user-a', {});

    expect(page.data[0].students).not.toHaveProperty('tenant_id');
    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          students: {
            select: expect.objectContaining({ tenant_id: true }),
          },
          invoices: {
            select: expect.objectContaining({
              tenant_id: true,
              student_id: true,
            }),
          },
        }),
      }),
    );
  });
});
