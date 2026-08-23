import { FinanceInvoicesController } from './finance-invoices.controller';
import { InvoicesService } from './invoices.service';

describe('FinanceInvoicesController pagination', () => {
  const invoices = {
    findAll: jest.fn().mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
    }),
    getStats: jest.fn().mockResolvedValue({ totalInvoiced: 0 }),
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

  it('forwards the validated school and calendar window to the summary aggregate', async () => {
    const scope = {
      organizationId: '1bb6359f-c5da-4aa1-a8e3-ab8f866eea03',
      startDate: '2026-03-01',
      endDate: '2026-03-31',
    };
    await controller.getSummary(req, scope);
    expect(invoices.getStats).toHaveBeenCalledWith('user-1', scope);
  });

  it('keeps the general summary tenant-wide when no school label is supplied', async () => {
    await controller.getSummary(req);
    expect(invoices.getStats).toHaveBeenCalledWith('user-1');
  });
});
