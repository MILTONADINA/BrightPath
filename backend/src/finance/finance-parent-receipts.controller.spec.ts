import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { FinanceParentReceiptsController } from './finance-parent-receipts.controller';

describe('FinanceParentReceiptsController', () => {
  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-1'],
  };
  const request = {
    user: { sub: 'parent-1' },
    organizationScope,
  } as any;
  const receipts = { findReceiptsByStudentInvoice: jest.fn() };
  const pdf = { receiptPdf: jest.fn() };
  let controller: FinanceParentReceiptsController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new FinanceParentReceiptsController(
      receipts as any,
      pdf as any,
    );
  });

  it('forwards the guarded student to the receipt-list query', () => {
    controller.list(request, 'student-1', 'invoice-1');
    expect(receipts.findReceiptsByStudentInvoice).toHaveBeenCalledWith(
      'parent-1',
      'student-1',
      'invoice-1',
      organizationScope,
    );
  });

  it('forwards the guarded student to receipt PDF authorization', () => {
    controller.pdfForStudent(request, 'student-1', 'payment-1');
    expect(pdf.receiptPdf).toHaveBeenCalledWith(
      'parent-1',
      'payment-1',
      organizationScope,
      'student-1',
      // FR-021: a non-payer audience adds no delegated-invoice restriction.
      undefined,
    );
  });

  it('admits only established finance and relationship roles', () => {
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        FinanceParentReceiptsController.prototype.list,
      ),
    ).toEqual([
      UserRole.ADMIN,
      UserRole.FINANCE,
      UserRole.BURSAR,
      UserRole.STUDENT,
      UserRole.PARENT,
    ]);
  });

  it('keeps the canonical parent-child relationship guard on both aliases', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, FinanceParentReceiptsController),
    ).toContain(ParentChildGuard);
  });
});
