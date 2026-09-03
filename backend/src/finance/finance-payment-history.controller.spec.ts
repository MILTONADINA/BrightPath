import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { FinancePaymentHistoryController } from './finance-payment-history.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { PaymentHistoryQueryDto } from './dto/payment-history-query.dto';

describe('FinancePaymentHistoryController', () => {
  let controller: FinancePaymentHistoryController;
  let prisma: any;
  const req = { user: { sub: 'parent-1', tenant_id: 't1' } } as never;
  const row = (id: string, invoiceId = 'inv-1', created = 2) => ({
    id,
    tenant_id: 't1',
    student_id: 'stu-1',
    invoice_id: invoiceId,
    // payments.amount is Decimal(15,2); Prisma hands back a Decimal, never a
    // JS number. Model that here so the mapper is exercised on the real type.
    amount: new Prisma.Decimal('1500.00'),
    currency: 'NGN',
    payment_method: 'mpesa',
    payment_date: new Date('2026-01-02T00:00:00.000Z'),
    payment_reference: `ref-${id}`,
    status: 'completed',
    created_at: new Date(created),
  });

  beforeEach(async () => {
    prisma = {
      payments: {
        findMany: jest.fn().mockResolvedValue([row('pay-1'), row('pay-2')]),
        count: jest.fn().mockResolvedValue(2),
      },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
    };
    prisma.$transaction = jest.fn(
      (operation: (tx: unknown) => Promise<unknown>) => operation(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancePaymentHistoryController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinancePaymentHistoryController);
  });

  it('maps an authoritative non-empty page and exposes real metadata', async () => {
    const result = await controller.getStudentPaymentHistory(req, 'stu-1', {
      limit: 20,
    });

    expect(result.data.length).toBeGreaterThan(0);
    // R122 / INV-MONEY: the timeline transports money as an exact decimal
    // string (PaymentHistoryItem.amount: string). A JSON number would have gone
    // through IEEE-754 before the parent's device ever rendered it.
    expect(result.data[0]).toMatchObject({
      id: 'pay-1',
      transaction_id: 'ref-pay-1',
      amount: '1500',
      currency: 'NGN',
    });
    expect(result.meta).toEqual({
      total: 2,
      limit: 20,
      hasMore: false,
      nextCursor: null,
    });
  });

  it('fails closed when a stored payment lacks authoritative money fields', async () => {
    prisma.payments.findMany.mockResolvedValue([
      { ...row('pay-incomplete'), amount: null },
    ]);
    prisma.payments.count.mockResolvedValue(1);

    await expect(
      controller.getStudentPaymentHistory(req, 'stu-1', { limit: 20 }),
    ).rejects.toThrow(
      'Payment pay-incomplete is missing an authoritative amount, currency, or status',
    );
  });

  it('pushes invoiceId into the tenant/student DB predicate before pagination', async () => {
    prisma.payments.findMany.mockResolvedValue([
      row('payment-older-than-100-W007', 'invoice-target-W007'),
    ]);
    prisma.payments.count.mockResolvedValue(1);

    const result = await controller.getStudentPaymentHistory(req, 'stu-1', {
      invoiceId: 'invoice-target-W007',
      limit: 20,
    });

    expect(result.data.length).toBeGreaterThan(0);
    expect(result.data.map((payment) => payment.id)).toEqual([
      'payment-older-than-100-W007',
    ]);
    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          student_id: 'stu-1',
          invoice_id: 'invoice-target-W007',
          deleted_at: null,
        }),
        take: 21,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('returns a stable continuation and preserves a complete final page', async () => {
    prisma.payments.findMany.mockResolvedValue([
      row('newest-W007', 'inv-1', 3),
      row('returned-W007', 'inv-1', 2),
      row('first-unseen-W007', 'inv-1', 1),
    ]);
    prisma.payments.count.mockResolvedValue(202);

    const first = await controller.getStudentPaymentHistory(req, 'stu-1', {
      limit: 2,
    });

    expect(first.data).toHaveLength(2);
    expect(first.meta.hasMore).toBe(true);
    expect(first.meta.nextCursor).toEqual(expect.any(String));

    prisma.payments.findMany.mockResolvedValue([row('final-W007')]);
    const final = await controller.getStudentPaymentHistory(req, 'stu-1', {
      limit: 2,
      after: first.meta.nextCursor!,
    });
    expect(final.data).toHaveLength(1);
    expect(final.meta.hasMore).toBe(false);
    expect(prisma.payments.findMany.mock.calls[1][0]).toMatchObject({
      cursor: { id: 'first-unseen-W007' },
      skip: 0,
    });
  });

  it('binds the validated payment-history DTO at the HTTP query boundary', () => {
    const args = Reflect.getMetadata(
      ROUTE_ARGS_METADATA,
      FinancePaymentHistoryController,
      'getStudentPaymentHistory',
    ) as Record<string, { index: number }>;
    const queryBinding = Object.values(args ?? {}).find(
      (binding) => binding.index === 2,
    );
    const paramTypes = Reflect.getMetadata(
      'design:paramtypes',
      FinancePaymentHistoryController.prototype,
      'getStudentPaymentHistory',
    ) as unknown[];

    expect(queryBinding).toBeDefined();
    expect(paramTypes[2]).toBe(PaymentHistoryQueryDto);
  });
});
