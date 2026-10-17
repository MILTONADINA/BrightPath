import { NotFoundException } from '@nestjs/common';
import { FinancePayerPaymentsService } from './finance-payer-payments.service';

describe('FinancePayerPaymentsService', () => {
  const payment = {
    id: 'payment-1',
    status: 'pending',
    receipt_number: 'receipt-1',
    amount: '25.00',
    currency: 'KES',
    payment_method: 'mpesa',
    payment_reference: 'checkout-1',
    payment_date: new Date('2026-08-25'),
    created_at: new Date('2026-08-25T00:00:00Z'),
    metadata: null,
    student_id: 'child-1',
    organization_id: 'school-1',
  };
  let prisma: any;
  let pdf: any;
  let service: FinancePayerPaymentsService;

  beforeEach(() => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      payments: { findFirst: jest.fn().mockResolvedValue(payment) },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'parent', organization_id: 'school-1' }]),
      },
      students: { findMany: jest.fn().mockResolvedValue([]) },
      guardians: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { student_guardians: [{ student_id: 'child-1' }] },
          ]),
      },
    };
    pdf = { receiptPdf: jest.fn().mockResolvedValue({ url: 'data:pdf' }) };
    service = new FinancePayerPaymentsService(prisma, pdf);
  });

  it('allows a route-authorized parent only for a linked child payment', async () => {
    const result = await service.status('parent-1', 'payment-1', ['parent']);
    expect(result).toMatchObject({ id: 'payment-1', status: 'pending' });
    expect(result).not.toHaveProperty('student_id');
    expect(prisma.payments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'payment-1',
          tenant_id: 't1',
          deleted_at: null,
        },
      }),
    );
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'parent-1', tenant_id: 't1' },
      }),
    );
  });

  it('derives a legacy null payment organization from its tenant-scoped invoice', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      ...payment,
      organization_id: null,
      invoices: { organization_id: 'school-1' },
    });

    await expect(
      service.status('parent-1', 'payment-1', ['parent']),
    ).resolves.toMatchObject({ id: 'payment-1' });
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'parent-1', tenant_id: 't1' },
      }),
    );
  });

  it('hides another family payment as not found', async () => {
    prisma.guardians.findMany.mockResolvedValueOnce([
      { student_guardians: [{ student_id: 'different-child' }] },
    ]);
    await expect(
      service.status('parent-1', 'payment-1', ['parent']),
    ).rejects.toThrow(NotFoundException);
  });

  it('fails closed when the route-authorizing roles are absent', async () => {
    await expect(service.status('parent-1', 'payment-1', [])).rejects.toThrow(
      NotFoundException,
    );
  });

  it('binds receipt rendering to the already-authorized student', async () => {
    await expect(
      service.receipt('parent-1', 'payment-1', ['parent']),
    ).resolves.toEqual({ url: 'data:pdf' });
    expect(pdf.receiptPdf).toHaveBeenCalledWith(
      'parent-1',
      'payment-1',
      undefined,
      'child-1',
    );
  });
});
