import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { FinanceSubscriptionReadsController } from './finance-subscription-reads.controller';

describe('FinanceSubscriptionReadsController', () => {
  const subscriptions = {
    invoicePage: jest.fn(),
    paymentPage: jest.fn(),
    billingSummary: jest.fn(),
  };
  const controller = new FinanceSubscriptionReadsController(
    subscriptions as never,
  );
  const request = { user: { sub: 'actor-a' } } as never;

  beforeEach(() => jest.clearAllMocks());

  it('threads the authenticated actor and validated cursor query to both pages', () => {
    const invoiceQuery = { limit: 20, after: 'invoice-cursor' };
    const paymentQuery = {
      limit: 50,
      after: 'payment-cursor',
      status: 'completed',
    };

    controller.invoices(request, invoiceQuery);
    controller.payments(request, paymentQuery);

    expect(subscriptions.invoicePage).toHaveBeenCalledWith(
      'actor-a',
      invoiceQuery,
    );
    expect(subscriptions.paymentPage).toHaveBeenCalledWith(
      'actor-a',
      paymentQuery,
    );
  });

  it('threads actor identity to the authoritative aggregate', () => {
    controller.summary(request);
    expect(subscriptions.billingSummary).toHaveBeenCalledWith('actor-a');
  });

  it.each(['invoices', 'payments', 'summary'] as const)(
    'keeps the canonical billing capability on %s',
    (handler) => {
      expect(
        Reflect.getMetadata(
          ROLES_KEY,
          FinanceSubscriptionReadsController.prototype[handler],
        ),
      ).toEqual([
        UserRole.ADMIN,
        UserRole.OWNER,
        UserRole.FINANCE,
        UserRole.BURSAR,
        UserRole.PLATFORM_ADMIN,
      ]);
    },
  );
});
