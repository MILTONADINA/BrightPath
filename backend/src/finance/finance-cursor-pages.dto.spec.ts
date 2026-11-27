import { FinanceSubscriptionsController } from './finance-subscriptions.controller';
import { FinanceFeeRemindersController } from './finance-fee-reminders.controller';
import { FinancePaymentGatewaysController } from './finance-payment-gateways.controller';
import {
  FeeReminderLogCursorPageDto,
  PaymentGatewayCursorPageDto,
  SubscriptionInvoiceCursorPageDto,
  SubscriptionPaymentCursorPageDto,
} from './dto/finance-cursor-pages.dto';

// INV-TRUTH-022 / INV-CONTRACT-023: the cursor-envelope 200 is a published schema.
describe('growing finance list 200 responses publish the cursor envelope', () => {
  const responseType = (proto: object, method: string) => {
    const fn = (proto as Record<string, unknown>)[method];
    return Reflect.getMetadata('swagger/apiResponse', fn as object)?.['200']
      ?.type;
  };

  it.each([
    [
      FinanceSubscriptionsController,
      'invoices',
      SubscriptionInvoiceCursorPageDto,
    ],
    [
      FinanceSubscriptionsController,
      'allInvoices',
      SubscriptionInvoiceCursorPageDto,
    ],
    [
      FinanceSubscriptionsController,
      'payments',
      SubscriptionPaymentCursorPageDto,
    ],
    [FinanceFeeRemindersController, 'listLogs', FeeReminderLogCursorPageDto],
    [
      FinancePaymentGatewaysController,
      'listGateways',
      PaymentGatewayCursorPageDto,
    ],
  ])('%p.%s', (controller, method, dto) => {
    expect(responseType(controller.prototype, method)).toBe(dto);
  });
});
