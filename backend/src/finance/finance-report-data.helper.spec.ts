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
    };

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
  });
});
