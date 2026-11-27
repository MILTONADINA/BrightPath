import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter } from 'events';
import { PrismaService } from '../prisma/prisma.service';

/**
 * The school invoice and receipt PDFs printed bare numbers — `Total: 15000.00`,
 * `Amount: 3000.00` — with no unit anywhere, while the platform-billing sibling
 * in the SAME file already emitted one. Both rows carry the unit
 * (`invoices.currency` / `payments.currency`, `String? @default("KES")`) and
 * both queries already load every scalar, so the omission was purely in the
 * rendering.
 *
 * A PDF's byte stream is compressed, so the sibling spec can only assert the
 * data-url shape. This one mocks pdfkit and reads the text the service actually
 * asked for.
 */
const lines: string[] = [];

jest.mock('pdfkit', () => {
  return jest.fn().mockImplementation(() => {
    const doc = new EventEmitter() as unknown as Record<string, unknown> &
      EventEmitter;
    const api = {
      text: (value: string) => {
        lines.push(String(value));
        return api;
      },
      fontSize: () => api,
      moveDown: () => api,
      end: () => {
        doc.emit('data', Buffer.from('%PDF-1.7 stub'));
        doc.emit('end');
        return api;
      },
    };
    Object.assign(doc, api);
    return doc;
  });
});

// Imported after the mock so the service picks up the stubbed constructor.

import { FinancePdfService } from './finance-pdf.service';

const U = 'user-1';
const T = 'tenant-1';

const invoice = (currency: string | null) => ({
  invoice_number: 'INV1',
  status: 'pending',
  currency,
  due_date: new Date('2026-07-01'),
  total_amount: 15000,
  amount_paid: 5000,
  invoiceItems: [{ description: 'Tuition', amount: 15000 }],
  students: { first_name: 'Ada', last_name: 'L', admission_number: 'A1' },
});

describe('finance PDFs name the currency', () => {
  let service: FinancePdfService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    invoices: { findFirst: jest.Mock };
    payments: { findFirst: jest.Mock };
    subscription_invoices: { findFirst: jest.Mock };
    $queryRaw: jest.Mock;
  };

  beforeEach(async () => {
    lines.length = 0;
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
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancePdfService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinancePdfService);
  });

  afterEach(() => jest.clearAllMocks());

  it('REGRESSION: an invoice PDF states the unit on every amount', async () => {
    prisma.invoices.findFirst.mockResolvedValue(invoice('NGN'));
    await service.invoicePdf(U, 'inv-1');

    expect(lines).toContain('Tuition  —  NGN 15000.00');
    expect(lines).toContain('Total: NGN 15000.00');
    expect(lines).toContain('Paid: NGN 5000.00');
    expect(lines).toContain('Balance: NGN 10000.00');
    // No amount may be printed bare.
    const bare = lines.filter((l) => /(Total|Paid|Balance): \d/.test(l));
    expect(bare).toEqual([]);
  });

  it('FR-009: refuses a legacy null-currency invoice instead of printing a default unit', async () => {
    prisma.invoices.findFirst.mockResolvedValue(invoice(null));
    await expect(service.invoicePdf(U, 'inv-1')).rejects.toMatchObject({
      code: 'FINANCE.CURRENCY.UNRESOLVED',
      status: 422,
    });

    // Neither the school (KES) nor the platform (USD) unit is invented.
    expect(lines.join('\n')).not.toMatch(/KES|USD/);
  });

  it('REGRESSION: a receipt PDF states the payment’s own unit', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      receipt_number: 'RCT1',
      amount: 3000,
      currency: 'GHS',
      payment_method: 'cash',
      status: 'completed',
      payment_date: new Date('2026-07-02'),
      students: null,
    });
    await service.receiptPdf(U, 'pay-1');

    expect(lines).toContain('Amount: GHS 3000.00');
  });

  it('FR-009: the platform-billing invoice with no currency is refused, not printed in USD', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValue({
      invoice_number: 'SUB1',
      status: 'open',
      currency: null,
      amount: 100,
      tax_amount: 0,
      total_amount: 100,
      line_items: [],
      billing_period_start: new Date('2026-07-01'),
      billing_period_end: new Date('2026-07-31'),
      due_date: new Date('2026-08-15'),
    });
    await expect(
      service.subscriptionInvoicePdf(U, 'sub-1'),
    ).rejects.toMatchObject({
      code: 'FINANCE.CURRENCY.UNRESOLVED',
      status: 422,
    });

    // A recorded platform currency is stated as-is.
    prisma.subscription_invoices.findFirst.mockResolvedValue({
      invoice_number: 'SUB2',
      status: 'open',
      currency: 'USD',
      amount: 100,
      tax_amount: 0,
      total_amount: 100,
      line_items: [],
      billing_period_start: new Date('2026-07-01'),
      billing_period_end: new Date('2026-07-31'),
      due_date: new Date('2026-08-15'),
    });
    await service.subscriptionInvoicePdf(U, 'sub-2');
    expect(lines.join('\n')).toContain('USD');
  });
});
