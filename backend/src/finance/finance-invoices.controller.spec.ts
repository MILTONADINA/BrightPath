import { FinanceInvoicesController } from './finance-invoices.controller';
import { InvoicesService } from './invoices.service';

describe('FinanceInvoicesController pagination', () => {
  const invoices = {
    findAll: jest.fn().mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
    }),
  } as unknown as jest.Mocked<InvoicesService>;
  const controller = new FinanceInvoicesController(invoices);
  const req = { user: { sub: 'user-1' } };

  afterEach(() => jest.clearAllMocks());

  it('forwards the cursor and limit so the list endpoint really advances', async () => {
    await controller.findAllInvoices(req, {
      status: 'pending',
      limit: 100,
      after: 'invoice-cursor-101',
    });

    expect(invoices.findAll).toHaveBeenCalledWith(
      'user-1',
      undefined,
      'pending',
      { startDate: undefined, endDate: undefined, termId: undefined },
      { limit: 100, after: 'invoice-cursor-101' },
    );
  });
});
