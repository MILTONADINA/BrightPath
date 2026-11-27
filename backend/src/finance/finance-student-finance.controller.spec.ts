import { FinanceStudentFinanceController } from './finance-student-finance.controller';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { FinanceStudentRecordGuard } from './finance-student-record.guard';

describe('FinanceStudentFinanceController pagination', () => {
  const payments = {
    verifyReceiptUniqueness: jest.fn(),
    createPaymentPlan: jest.fn(),
  };
  const invoices = {
    findAll: jest.fn(),
    findUnpaidByStudent: jest.fn(),
  };
  const students = { getStatement: jest.fn() };
  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-1'],
  };
  const request = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope,
  } as any;
  let controller: FinanceStudentFinanceController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new FinanceStudentFinanceController(
      payments as any,
      invoices as any,
      students as any,
    );
  });

  it('forwards the validated cursor and limit to the invoice query', () => {
    controller.getStudentInvoices(request, 'student-1', {
      after: 'invoice-cursor',
      limit: 37,
    });
    expect(invoices.findAll).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      undefined,
      undefined,
      { after: 'invoice-cursor', limit: 37 },
      organizationScope,
    );
  });

  it('preserves the legacy summary response while unwrapping statement data', async () => {
    students.getStatement.mockResolvedValue({
      data: {
        invoices: [{ id: 'invoice-1' }],
        payments: [],
        summary: {
          totalInvoiced: '100.00',
          totalPaid: '25.00',
          totalOutstanding: '75.00',
          currencies: ['KES'],
          byCurrency: [
            {
              currency: 'KES',
              totalInvoiced: '100.00',
              totalPaid: '25.00',
              totalOutstanding: '75.00',
            },
          ],
        },
      },
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
    });

    await expect(
      controller.getStudentFinancialSummary(request, 'student-1'),
    ).resolves.toEqual({
      invoices: [{ id: 'invoice-1' }],
      payments: [],
      summary: {
        totalInvoiced: '100.00',
        totalPaid: '25.00',
        balance: '75.00',
        currencies: ['KES'],
        byCurrency: [
          {
            currency: 'KES',
            totalInvoiced: '100.00',
            totalPaid: '25.00',
            totalOutstanding: '75.00',
          },
        ],
      },
    });
  });

  it('keeps the summary route available to the bursar consumer', () => {
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        FinanceStudentFinanceController.prototype.getStudentFinancialSummary,
      ),
    ).toContain(UserRole.BURSAR);
  });

  it.each(['getStudentFinancialSummary', 'getStudentInvoices'] as const)(
    '%s applies the role-row-paired student record guard',
    (handler) => {
      expect(
        Reflect.getMetadata(
          GUARDS_METADATA,
          FinanceStudentFinanceController.prototype[handler],
        ),
      ).toContain(FinanceStudentRecordGuard);
    },
  );
});
