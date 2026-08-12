import { FinanceStudentFinanceController } from './finance-student-finance.controller';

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
  const request = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
  let controller: FinanceStudentFinanceController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new FinanceStudentFinanceController(
      payments as any,
      invoices as any,
      students as any,
    );
  });

  it('forwards the validated page and limit to the paginated invoice query', () => {
    controller.getStudentInvoices(request, 'student-1', { page: 3, limit: 37 });
    expect(invoices.findAll).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      undefined,
      undefined,
      { page: 3, limit: 37 },
    );
  });

  it('preserves the legacy summary response while unwrapping statement data', async () => {
    students.getStatement.mockResolvedValue({
      data: {
        invoices: [{ id: 'invoice-1' }],
        payments: [],
        summary: { totalInvoiced: 100, totalPaid: 25, totalOutstanding: 75 },
      },
      meta: { total: 1, page: 1, limit: 100, hasMore: false },
    });

    await expect(
      controller.getStudentFinancialSummary(request, 'student-1'),
    ).resolves.toEqual({
      invoices: [{ id: 'invoice-1' }],
      payments: [],
      summary: { totalInvoiced: 100, totalPaid: 25, balance: 75 },
    });
  });
});
