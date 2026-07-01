import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceDocumentsController } from './finance-documents.controller';
import { FinancePdfService } from './finance-pdf.service';
import { FinanceEmailService } from './finance-email.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinanceDocumentsController', () => {
  let controller: FinanceDocumentsController;
  let pdf: jest.Mocked<FinancePdfService>;
  let email: jest.Mocked<FinanceEmailService>;

  beforeEach(async () => {
    pdf = {
      invoicePdf: jest.fn().mockResolvedValue({ url: 'data:...' }),
      receiptPdf: jest.fn().mockResolvedValue({ url: 'data:...' }),
    } as unknown as jest.Mocked<FinancePdfService>;
    email = {
      sendReceiptEmail: jest.fn().mockResolvedValue({ sent: true }),
      resendSubscriptionInvoice: jest.fn().mockResolvedValue({ sent: true }),
    } as unknown as jest.Mocked<FinanceEmailService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceDocumentsController],
      providers: [
        { provide: FinancePdfService, useValue: pdf },
        { provide: FinanceEmailService, useValue: email },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceDocumentsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('invoicePdf / receiptPdf delegate by id', async () => {
    await controller.invoicePdf(req, { invoiceId: 'inv-1' });
    expect(pdf.invoicePdf).toHaveBeenCalledWith('u-1', 'inv-1');
    await controller.receiptPdf(req, { paymentId: 'pay-1' });
    expect(pdf.receiptPdf).toHaveBeenCalledWith('u-1', 'pay-1');
  });

  it('studentInvoicePdf binds invoice to the guarded student (IDOR-safe)', async () => {
    await controller.studentInvoicePdf(req, 'stu-1', 'inv-1');
    // studentId is forwarded so the PDF service scopes the invoice to the
    // student the ParentChildGuard verified — not just the tenant.
    expect(pdf.invoicePdf).toHaveBeenCalledWith('u-1', 'inv-1', 'stu-1');
  });

  it('receiptEmail delegates payment + recipient', async () => {
    await controller.receiptEmail(req, {
      paymentId: 'pay-1',
      recipientEmail: 'a@x.com',
    });
    expect(email.sendReceiptEmail).toHaveBeenCalledWith(
      'u-1',
      'pay-1',
      'a@x.com',
    );
  });

  it('resendSubscriptionInvoice delegates the JWT sub + invoice id', async () => {
    const res = await controller.resendSubscriptionInvoice(req, 'sub-inv-1');
    expect(email.resendSubscriptionInvoice).toHaveBeenCalledWith(
      'u-1',
      'sub-inv-1',
    );
    expect(res).toEqual({ sent: true });
  });

  it('falls back to empty sub when JWT has none', async () => {
    await controller.invoicePdf({ user: {} } as unknown as Request, {
      invoiceId: 'inv-1',
    });
    expect(pdf.invoicePdf).toHaveBeenCalledWith('', 'inv-1');
  });
});
