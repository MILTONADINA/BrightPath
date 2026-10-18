import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceDocumentsController } from './finance-documents.controller';
import { FinancePdfService } from './finance-pdf.service';
import { FinanceEmailService } from './finance-email.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

const organizationScope = {
  tenantWide: false,
  organizationIds: ['school-1'],
};
const req = {
  user: { sub: 'u-1' },
  organizationScope,
} as unknown as RoleScopedRequest;
const SUB_INVOICE_ID = '9d8b82fe-ddf0-4f29-a87b-e88a7d1407c4';
const RESEND_KEY = `subscription-invoice:${SUB_INVOICE_ID}:b3638391-a0e5-4d67-a9ca-bde42e48e942`;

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
    expect(pdf.invoicePdf).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      undefined,
      organizationScope,
    );
    await controller.receiptPdf(req, { paymentId: 'pay-1' });
    expect(pdf.receiptPdf).toHaveBeenCalledWith(
      'u-1',
      'pay-1',
      organizationScope,
    );
  });

  it('studentInvoicePdf binds invoice to the guarded student (IDOR-safe)', async () => {
    await controller.studentInvoicePdf(req, 'stu-1', 'inv-1');
    // studentId is forwarded so the PDF service scopes the invoice to the
    // student the ParentChildGuard verified — not just the tenant.
    expect(pdf.invoicePdf).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      'stu-1',
      organizationScope,
    );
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
      organizationScope,
    );
  });

  it('resendSubscriptionInvoice delegates the JWT sub + invoice id', async () => {
    const res = await controller.resendSubscriptionInvoice(
      req,
      SUB_INVOICE_ID,
      RESEND_KEY,
    );
    expect(email.resendSubscriptionInvoice).toHaveBeenCalledWith(
      'u-1',
      SUB_INVOICE_ID,
    );
    expect(res).toEqual({ sent: true });
  });

  it('requires a caller operation key before resending', () => {
    expect(() =>
      controller.resendSubscriptionInvoice(req, SUB_INVOICE_ID),
    ).toThrow('A valid invoice resend idempotency key is required');
    expect(email.resendSubscriptionInvoice).not.toHaveBeenCalled();
  });

  it('admits canonical owner and bursar roles for invoice delivery', () => {
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        FinanceDocumentsController.prototype.resendSubscriptionInvoice,
      ),
    ).toEqual([
      UserRole.ADMIN,
      UserRole.OWNER,
      UserRole.FINANCE,
      UserRole.BURSAR,
    ]);
  });

  it('falls back to empty sub when JWT has none', async () => {
    await expect(async () =>
      controller.invoicePdf(requestFixture({ user: {} }), {
        invoiceId: 'inv-1',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(pdf.invoicePdf).not.toHaveBeenCalled();
  });
});
