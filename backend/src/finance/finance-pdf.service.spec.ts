import { Test, TestingModule } from '@nestjs/testing';
import { FinancePdfService } from './finance-pdf.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinancePdfService', () => {
  let service: FinancePdfService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      invoices: { findFirst: jest.fn() },
      payments: { findFirst: jest.fn() },
      subscription_invoices: { findFirst: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
    };
    prisma.$transaction = jest.fn((operation: (tx: unknown) => unknown) =>
      operation(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancePdfService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinancePdfService);
  });

  afterEach(() => jest.clearAllMocks());

  it('invoicePdf renders a base64 PDF data-url', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({
      currency: 'KES',
      invoice_number: 'INV1',
      status: 'pending',
      due_date: new Date('2026-07-01'),
      total_amount: 10000,
      amount_paid: 3000,
      invoiceItems: [{ description: 'Tuition', amount: 10000 }],
      students: { first_name: 'Ada', last_name: 'L', admission_number: 'A1' },
    });
    const res = await service.invoicePdf(U, 'inv-1');
    expect(res?.url.startsWith('data:application/pdf;base64,')).toBe(true);
    expect(res!.url.length).toBeGreaterThan(100);
    expect(prisma.invoices.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'inv-1',
      tenant_id: T,
      deleted_at: null,
    });
  });

  it('invoicePdf binds the where-clause to studentId when supplied', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({
      currency: 'KES',
      invoice_number: 'INV3',
      status: 'pending',
      due_date: new Date('2026-07-01'),
      total_amount: 5000,
      amount_paid: 0,
      invoiceItems: [],
      students: null,
    });
    const res = await service.invoicePdf(U, 'inv-3', 'stu-1');
    expect(res?.url.startsWith('data:application/pdf;base64,')).toBe(true);
    expect(prisma.invoices.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'inv-3',
      tenant_id: T,
      deleted_at: null,
      student_id: 'stu-1',
    });
  });

  it('invoicePdf omits student_id from the where-clause when not supplied', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({
      currency: 'KES',
      invoice_number: 'INV4',
      status: 'pending',
      due_date: null,
      total_amount: 0,
      amount_paid: 0,
      invoiceItems: [],
      students: null,
    });
    await service.invoicePdf(U, 'inv-4');
    expect(prisma.invoices.findFirst.mock.calls[0][0].where).not.toHaveProperty(
      'student_id',
    );
  });

  it('receiptPdf renders a base64 PDF data-url', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      currency: 'KES',
      receipt_number: 'RCT1',
      amount: 3000,
      payment_method: 'cash',
      status: 'completed',
      payment_date: new Date('2026-07-02'),
      students: { first_name: 'Ada', last_name: 'L', admission_number: 'A1' },
    });
    const res = await service.receiptPdf(U, 'pay-1');
    expect(res?.url.startsWith('data:application/pdf;base64,')).toBe(true);
    expect(prisma.payments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ deleted_at: null }),
      }),
    );
  });

  it('binds a relationship-scoped receipt PDF to both payment and invoice student ownership', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce(null);

    await service.receiptPdf(
      U,
      'pay-parent',
      { organizationIds: ['org-1'], tenantWide: false },
      'student-guarded',
    );

    expect(prisma.payments.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'pay-parent',
      tenant_id: T,
      student_id: 'student-guarded',
      AND: expect.arrayContaining([
        {
          students: { is: { organization_id: { in: ['org-1'] } } },
        },
      ]),
      invoices: {
        is: {
          tenant_id: T,
          student_id: 'student-guarded',
        },
      },
      deleted_at: null,
    });
  });

  it('invoicePdf renders without a student, items, or due date', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({
      currency: 'KES',
      invoice_number: 'INV2',
      status: 'draft',
      due_date: null,
      total_amount: null,
      amount_paid: null,
      invoiceItems: null,
      students: null,
    });
    const res = await service.invoicePdf(U, 'inv-2');
    expect(res?.url.startsWith('data:application/pdf;base64,')).toBe(true);
  });

  it('receiptPdf renders without a student or payment date', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      currency: 'KES',
      receipt_number: 'RCT2',
      amount: null,
      payment_method: 'cash',
      status: 'pending',
      payment_date: null,
      students: null,
    });
    const res = await service.receiptPdf(U, 'pay-2');
    expect(res?.url.startsWith('data:application/pdf;base64,')).toBe(true);
  });

  it('subscriptionInvoicePdf renders a tenant-scoped base64 PDF data-url', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValueOnce({
      invoice_number: 'SUB1',
      status: 'pending',
      amount: 4000,
      tax_amount: 640,
      total_amount: 4640,
      currency: 'KES',
      billing_period_start: new Date('2026-07-01'),
      billing_period_end: new Date('2026-07-31'),
      due_date: new Date('2026-08-01'),
      line_items: [{ description: 'Pro plan', amount: 4000 }],
    });
    const res = await service.subscriptionInvoicePdf(U, 'sub-1');
    expect(res?.url.startsWith('data:application/pdf;base64,')).toBe(true);
    expect(res!.url.length).toBeGreaterThan(100);
    expect(
      prisma.subscription_invoices.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: 'sub-1', tenant_id: T });
  });

  it('subscriptionInvoicePdf renders without line items / defaults', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValueOnce({
      invoice_number: 'SUB2',
      status: null,
      amount: 0,
      tax_amount: null,
      total_amount: 0,
      // FR-009: the unit is the one thing never defaulted (refusal is pinned
      // in finance-pdf-currency.spec.ts).
      currency: 'USD',
      billing_period_start: new Date('2026-07-01'),
      billing_period_end: new Date('2026-07-31'),
      due_date: new Date('2026-08-01'),
      line_items: null,
    });
    const res = await service.subscriptionInvoicePdf(U, 'sub-2');
    expect(res?.url.startsWith('data:application/pdf;base64,')).toBe(true);
  });

  it('binds a platform-authorized PDF to the supplied target tenant', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);
    await service.subscriptionInvoicePdf(U, 'sub-platform', 'tenant-customer');
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(
      prisma.subscription_invoices.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'sub-platform',
      tenant_id: 'tenant-customer',
    });
  });

  it('returns null when not found / no tenant', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    expect(await service.invoicePdf(U, 'inv-x')).toBeNull();
    prisma.payments.findFirst.mockResolvedValueOnce(null);
    expect(await service.receiptPdf(U, 'pay-x')).toBeNull();
    prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);
    expect(await service.subscriptionInvoicePdf(U, 'sub-x')).toBeNull();
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.invoicePdf(U, 'inv-1')).toBeNull();
    expect(await service.receiptPdf(U, 'pay-1')).toBeNull();
    expect(await service.subscriptionInvoicePdf(U, 'sub-1')).toBeNull();
  });
});
