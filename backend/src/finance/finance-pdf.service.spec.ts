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
    };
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

  it('receiptPdf renders a base64 PDF data-url', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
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

  it('invoicePdf renders without a student, items, or due date', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({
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

  it('returns null when not found / no tenant', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    expect(await service.invoicePdf(U, 'inv-x')).toBeNull();
    prisma.payments.findFirst.mockResolvedValueOnce(null);
    expect(await service.receiptPdf(U, 'pay-x')).toBeNull();
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.invoicePdf(U, 'inv-1')).toBeNull();
    expect(await service.receiptPdf(U, 'pay-1')).toBeNull();
  });
});
