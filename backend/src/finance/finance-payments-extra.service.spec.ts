import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { FinancePaymentsExtraService } from './finance-payments-extra.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

const pendingReplay = (overrides: Record<string, unknown> = {}) => ({
  id: 'pay-existing',
  invoice_id: 'inv-1',
  student_id: 's-1',
  amount: '5000.00',
  currency: 'KES',
  payment_method: 'online',
  organization_id: null,
  invoices: {
    tenant_id: T,
    student_id: 's-1',
    currency: 'KES',
    organization_id: null,
  },
  ...overrides,
});

describe('FinancePaymentsExtraService', () => {
  let service: FinancePaymentsExtraService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    payments: { findFirst: jest.Mock; findMany: jest.Mock; create: jest.Mock };
    invoices: { findFirst: jest.Mock; findMany: jest.Mock };
    tenants: { findUnique: jest.Mock };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      payments: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'pay-new' }),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          student_id: 's-1',
          organization_id: null,
          currency: 'KES',
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      // payment_date is @db.Date; resolveTenantLocalDate reads the tenant tz.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $queryRaw: jest.fn(
        async (query: { sql?: string; strings?: readonly string[] }) => {
          const sql = query.sql ?? query.strings?.join('?') ?? '';
          if (sql.includes('locked_invoice AS MATERIALIZED'))
            return [{ invoices: 1n }];
          if (sql.includes('locked_payment AS MATERIALIZED'))
            return [{ payments: 1n }];
          return [
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ];
        },
      ),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      (operation: (tx: unknown) => unknown) => operation(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancePaymentsExtraService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinancePaymentsExtraService);
  });

  afterEach(() => jest.clearAllMocks());

  it('findDuplicate matches reference + method, scoped by tenant', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({ id: 'dup' });
    const res = await service.findDuplicate(U, 'TXN-1', 'mpesa');
    expect(prisma.payments.findFirst.mock.calls.at(-1)[0].where).toMatchObject({
      tenant_id: T,
      payment_reference: 'TXN-1',
      payment_method: 'mpesa',
      deleted_at: null,
    });
    expect(res).toEqual({ id: 'dup' });
  });

  it('findDuplicate omits the method filter when not given + null on empty txn', async () => {
    await service.findDuplicate(U, 'TXN-1');
    expect(
      prisma.payments.findFirst.mock.calls.at(-1)[0].where,
    ).not.toHaveProperty('payment_method');
    expect(await service.findDuplicate(U, '')).toBeNull();
  });

  it('findReceiptsByInvoice filters to completed payments', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([{ id: 'r1' }]);
    const res = await service.findReceiptsByInvoice(U, 'inv-1');
    expect(prisma.payments.findMany.mock.calls.at(-1)[0].where).toMatchObject({
      tenant_id: T,
      invoice_id: 'inv-1',
      status: 'completed',
      deleted_at: null,
    });
    expect(res).toEqual([{ id: 'r1' }]);
  });

  it('materializes completed receipts beyond the first full database page', async () => {
    const first = Array.from({ length: 100 }, (_, index) => ({
      id: `receipt-${index}`,
    }));
    prisma.payments.findMany
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce([{ id: 'receipt-100' }]);

    await expect(
      service.findReceiptsByInvoice(U, 'inv-1'),
    ).resolves.toHaveLength(101);
    expect(prisma.payments.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        cursor: { id: 'receipt-99' },
        skip: 1,
      }),
    );
  });

  it('binds parent receipts to the guarded student and matching invoice relationship', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([{ id: 'r-parent' }]);

    const res = await service.findReceiptsByStudentInvoice(
      U,
      'student-guarded',
      'invoice-1',
      { organizationIds: ['org-1'], tenantWide: false },
    );

    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          student_id: 'student-guarded',
          invoice_id: 'invoice-1',
          AND: expect.arrayContaining([
            {
              students: {
                is: { organization_id: { in: ['org-1'] } },
              },
            },
          ]),
          status: 'completed',
          deleted_at: null,
          invoices: {
            is: {
              tenant_id: T,
              student_id: 'student-guarded',
              deleted_at: null,
            },
          },
        }),
      }),
    );
    expect(res).toEqual([{ id: 'r-parent' }]);
  });

  it('findUnreconciledInvoices filters by some non-completed payment', async () => {
    await service.findUnreconciledInvoices(U);
    expect(prisma.invoices.findMany.mock.calls.at(-1)[0].where).toMatchObject({
      tenant_id: T,
      payments: {
        some: {
          tenant_id: T,
          deleted_at: null,
          status: { not: 'completed' },
        },
      },
    });
  });

  it('materializes unreconciled invoices beyond the first full database page', async () => {
    const first = Array.from({ length: 100 }, (_, index) => ({
      id: `invoice-${index}`,
    }));
    prisma.invoices.findMany
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce([{ id: 'invoice-100' }]);

    await expect(service.findUnreconciledInvoices(U)).resolves.toHaveLength(
      101,
    );
    expect(prisma.invoices.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        cursor: { id: 'invoice-99' },
        skip: 1,
      }),
    );
  });

  it('createPending creates a pending payment with student from the invoice', async () => {
    const res = await service.createPending(U, {
      invoiceId: 'inv-1',
      amount: 5000,
      paymentIntentId: 'pi_1',
    });
    const data = prisma.payments.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: T,
      invoice_id: 'inv-1',
      student_id: 's-1',
      amount: 5000,
      status: 'pending',
      payment_reference: 'pi_1',
      receipt_number: 'pi_1',
    });
    // Prisma receives UTC midnight for the tenant-local calendar day.
    const tenantDay = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Nairobi',
    }).format(new Date());
    expect(data.payment_date).toEqual(new Date(`${tenantDay}T00:00:00.000Z`));
    expect(prisma.tenants.findUnique).toHaveBeenCalled();
    expect(res).toEqual({ paymentId: 'pay-new' });
  });

  it('createPending preserves an exact positive sub-unit amount', async () => {
    await service.createPending(U, {
      invoiceId: 'inv-1',
      amount: '0.50',
      paymentIntentId: 'pi_subunit',
    });
    expect(prisma.payments.create.mock.calls[0][0].data.amount).toBe('0.50');
  });

  it('createPending is idempotent — returns the existing payment for a repeat intent', async () => {
    const replay = pendingReplay();
    prisma.payments.findFirst
      .mockResolvedValueOnce({ id: replay.id })
      .mockResolvedValueOnce(replay);
    const res = await service.createPending(U, {
      invoiceId: 'inv-1',
      amount: 5000,
      paymentIntentId: 'pi_1',
    });
    expect(res).toEqual({ paymentId: 'pay-existing' });
    expect(prisma.payments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ deleted_at: null }),
      }),
    );
    expect(prisma.invoices.findFirst).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('replays a committed intent after the invoice lifecycle changes', async () => {
    const replay = pendingReplay({ id: 'pay-committed' });
    prisma.payments.findFirst
      .mockResolvedValueOnce({ id: replay.id })
      .mockResolvedValueOnce(replay);
    prisma.invoices.findFirst.mockRejectedValueOnce(
      new Error('invoice was deleted or reparented'),
    );

    await expect(
      service.createPending(U, {
        invoiceId: 'inv-1',
        amount: '5000.00',
        paymentIntentId: 'pi-committed',
      }),
    ).resolves.toEqual({ paymentId: 'pay-committed' });

    expect(prisma.invoices.findFirst).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects a changed committed intent before consulting current invoice state', async () => {
    const replay = pendingReplay({
      id: 'pay-other-terms',
      amount: '4999.99',
    });
    prisma.payments.findFirst
      .mockResolvedValueOnce({ id: replay.id })
      .mockResolvedValueOnce(replay);

    await expect(
      service.createPending(U, {
        invoiceId: 'inv-1',
        amount: '5000.00',
        paymentIntentId: 'pi-committed',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.invoices.findFirst).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('binds a P2002 loser to the exact invoice/student/amount/currency winner', async () => {
    const winner = pendingReplay({ id: 'pay-winner' });
    prisma.payments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: winner.id })
      .mockResolvedValueOnce(winner);
    prisma.payments.create.mockRejectedValueOnce({ code: 'P2002' });

    await expect(
      service.createPending(U, {
        invoiceId: 'inv-1',
        amount: '5000.00',
        paymentIntentId: 'pi-race',
      }),
    ).resolves.toEqual({ paymentId: 'pay-winner' });
  });

  it('rejects a P2002 winner whose payment identity differs', async () => {
    const winner = pendingReplay({
      id: 'pay-other',
      invoice_id: 'inv-other',
    });
    prisma.payments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: winner.id })
      .mockResolvedValueOnce(winner);
    prisma.payments.create.mockRejectedValueOnce({ code: 'P2002' });

    await expect(
      service.createPending(U, {
        invoiceId: 'inv-1',
        amount: '5000.00',
        paymentIntentId: 'pi-race',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it.each([
    ['student', { student_id: 'student-other' }],
    ['currency', { currency: 'USD' }],
    ['organization', { organization_id: 'org-other' }],
    ['method', { payment_method: 'cash' }],
    [
      'invoice tenant',
      {
        invoices: {
          tenant_id: 'tenant-other',
          student_id: 's-1',
          currency: 'KES',
          organization_id: null,
        },
      },
    ],
  ])(
    'rejects a committed intent whose stored %s is not bound to its invoice',
    async (_field, override) => {
      const replay = pendingReplay(override);
      prisma.payments.findFirst
        .mockResolvedValueOnce({ id: replay.id })
        .mockResolvedValueOnce(replay);

      await expect(
        service.createPending(U, {
          invoiceId: 'inv-1',
          amount: '5000.00',
          paymentIntentId: 'pi-committed',
        }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(prisma.invoices.findFirst).not.toHaveBeenCalled();
      expect(prisma.payments.create).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['method', { payment_method: 'cash' }],
    ['organization', { organization_id: 'org-other' }],
  ])(
    'rejects a P2002 winner with a different %s effect',
    async (_field, override) => {
      const winner = pendingReplay({ id: 'pay-winner', ...override });
      prisma.payments.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: winner.id })
        .mockResolvedValueOnce(winner);
      prisma.payments.create.mockRejectedValueOnce({ code: 'P2002' });

      await expect(
        service.createPending(U, {
          invoiceId: 'inv-1',
          amount: '5000.00',
          paymentIntentId: 'pi-race',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    },
  );

  it('createPending throws Forbidden without a tenant, NotFound for a missing invoice', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.createPending(U, {
        invoiceId: 'x',
        amount: 1,
        paymentIntentId: 'p',
      }),
    ).rejects.toThrow(ForbiddenException);
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.createPending(U, {
        invoiceId: 'x',
        amount: 1,
        paymentIntentId: 'p2',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('REGRESSION: stamps createPending with the INVOICE currency, not the KES default', async () => {
    // The third route with this omission. payments.currency is
    // @default("KES"), so a non-KES invoice was settled by a payment row
    // claiming KES and reconciliation summed two currencies as one.
    prisma.payments.findFirst.mockResolvedValueOnce(null);
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 'stu-1',
      currency: 'usd',
    });
    prisma.payments.create.mockResolvedValueOnce({ id: 'pay-1' });

    await service.createPending(U, {
      invoiceId: 'inv-1',
      amount: 100,
      paymentIntentId: 'pi_1',
    });

    expect(prisma.payments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ currency: 'USD' }),
      }),
    );
  });

  it('rejects tenant-dependent reads without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.findDuplicate(U, 'TXN-1')).toBeNull();
    await expect(service.findReceiptsByInvoice(U, 'inv-1')).rejects.toThrow(
      'No tenant context',
    );
    await expect(
      service.findReceiptsByStudentInvoice(U, 'student-1', 'inv-1'),
    ).rejects.toThrow('No tenant context');
    await expect(service.findUnreconciledInvoices(U)).rejects.toThrow(
      'No tenant context',
    );
  });
});
