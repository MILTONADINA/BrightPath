import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinancePaymentsExtraService } from './finance-payments-extra.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinancePaymentsExtraService', () => {
  let service: FinancePaymentsExtraService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    payments: { findFirst: jest.Mock; findMany: jest.Mock; create: jest.Mock };
    invoices: { findFirst: jest.Mock; findMany: jest.Mock };
    tenants: { findUnique: jest.Mock };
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
        findFirst: jest.fn().mockResolvedValue({ student_id: 's-1' }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      // payment_date is @db.Date; resolveTenantLocalDate reads the tenant tz.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
    };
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
          AND: [
            {
              OR: [
                { organization_id: { in: ['org-1'] } },
                {
                  organization_id: null,
                  students: {
                    is: { organization_id: { in: ['org-1'] } },
                  },
                },
              ],
            },
          ],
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
      payments: { some: { status: { not: 'completed' } } },
    });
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

  it('createPending is idempotent — returns the existing payment for a repeat intent', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({ id: 'pay-existing' });
    const res = await service.createPending(U, {
      invoiceId: 'inv-1',
      amount: 5000,
      paymentIntentId: 'pi_1',
    });
    expect(res).toEqual({ paymentId: 'pay-existing' });
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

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

  it('reads degrade safely without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.findDuplicate(U, 'TXN-1')).toBeNull();
    expect(await service.findReceiptsByInvoice(U, 'inv-1')).toEqual([]);
    expect(
      await service.findReceiptsByStudentInvoice(U, 'student-1', 'inv-1'),
    ).toEqual([]);
    expect(await service.findUnreconciledInvoices(U)).toEqual([]);
  });
});
