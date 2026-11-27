import { loadCompleteFinanceReportData } from './finance-report-data.helper';

describe('loadCompleteFinanceReportData', () => {
  it('INV-TRUTH-004 exhausts invoice and payment pages before export', async () => {
    const invoicePage = Array.from({ length: 10_000 }, (_, index) => ({
      id: `invoice-${String(index).padStart(5, '0')}`,
    }));
    const paymentPage = Array.from({ length: 10_000 }, (_, index) => ({
      id: `payment-${String(index).padStart(5, '0')}`,
    }));
    const prisma = {
      invoices: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce(invoicePage)
          .mockResolvedValueOnce([{ id: 'invoice-10000' }]),
      },
      payments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce(paymentPage)
          .mockResolvedValueOnce([{ id: 'payment-10000' }]),
      },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      (work: (tx: typeof prisma) => unknown) => work(prisma),
    );

    const result = await loadCompleteFinanceReportData(
      prisma as never,
      'tenant-1',
    );

    expect(result.invoices).toHaveLength(10_001);
    expect(result.payments).toHaveLength(10_001);
    expect(prisma.invoices.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        cursor: { id: 'invoice-09999' },
        skip: 1,
      }),
    );
    expect(prisma.payments.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        cursor: { id: 'payment-09999' },
        skip: 1,
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
      timeout: 30_000,
    });
  });

  it.each([
    ['missing invoice relation', 'poisoned_invoice_relation'],
    ['cross-tenant payment relation', 'poisoned_payment_relation'],
  ] as const)(
    'fails before workbook materialization for a %s',
    async (_label, poisonedKey) => {
      const prisma = {
        invoices: { findMany: jest.fn() },
        payments: { findMany: jest.fn() },
        $queryRaw: jest.fn().mockResolvedValue([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
            [poisonedKey]: true,
          },
        ]),
        $transaction: jest.fn(),
      };
      prisma.$transaction.mockImplementation(
        (work: (tx: typeof prisma) => unknown) => work(prisma),
      );

      await expect(
        loadCompleteFinanceReportData(prisma as never, 'tenant-1'),
      ).rejects.toThrow(
        'Finance workbook relation ownership could not be established',
      );
      expect(prisma.invoices.findMany).not.toHaveBeenCalled();
      expect(prisma.payments.findMany).not.toHaveBeenCalled();
    },
  );
});
