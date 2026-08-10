import { FinancePaymentsController } from './finance-payments.controller';
import { PaymentsService } from './payments.service';

describe('FinancePaymentsController role scope', () => {
  const paymentService = { findByInvoiceIds: jest.fn() };
  const controller = new FinancePaymentsController(
    paymentService as unknown as PaymentsService,
  );
  const invoiceId = '11111111-1111-4111-8111-111111111111';

  afterEach(() => jest.clearAllMocks());

  it('passes only route-authorized roles into family-scoped invoice reads', () => {
    controller.getPaymentsByInvoices(
      {
        user: { sub: 'parent-1' },
        userRoles: ['parent', 'nurse'],
        authorizedRoles: ['parent'],
      },
      invoiceId,
    );

    expect(paymentService.findByInvoiceIds).toHaveBeenCalledWith(
      'parent-1',
      [invoiceId],
      ['parent'],
    );
  });

  it('retains a staff role that actually authorized the route', () => {
    controller.getPaymentsByInvoices(
      {
        user: { sub: 'finance-1' },
        userRoles: ['parent', 'finance'],
        authorizedRoles: ['parent', 'finance'],
      },
      invoiceId,
    );

    expect(paymentService.findByInvoiceIds).toHaveBeenCalledWith(
      'finance-1',
      [invoiceId],
      ['parent', 'finance'],
    );
  });
});
