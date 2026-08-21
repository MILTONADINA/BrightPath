// R47: the parent fee screens hardcoded a 'KES' symbol, mislabeling every
// non-KES tenant's fees across the 54-country footprint. feeMoneyFormat uses the
// invoice's own currency code.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';
import 'package:brightpath/features/payments/presentation/money_format.dart';

void main() {
  group('feeMoneyFormat', () {
    test('uses the given currency code as the symbol', () {
      expect(feeMoneyFormat('NGN').format(50000), contains('NGN'));
      expect(feeMoneyFormat('GHS').format(1200), contains('GHS'));
      expect(feeMoneyFormat('KES').format(300), contains('KES'));
    });

    test('does not force KES for a non-KES currency', () {
      final formatted = feeMoneyFormat('ZAR').format(999);
      expect(formatted, isNot(contains('KES')));
      expect(formatted, contains('ZAR'));
    });

    test('does not round a fractional invoice balance to another amount', () {
      final formatted = feeMoneyFormat('KES').format(100.50);

      expect(formatted, contains('100.50'));
    });
  });

  group('outstandingByCurrency', () {
    Invoice inv(String currency, double balance) => Invoice(
          id: 'i-$currency-$balance',
          invoiceNumber: 'INV',
          studentId: 's1',
          totalAmount: balance,
          amountPaid: 0,
          balance: balance,
          status: 'pending',
          currency: currency,
          dueDate: DateTime(2026, 3, 1),
        );

    // The header folded EVERY balance into one number and labelled it
    // `invoices.first.currency`, so a family holding a KES invoice and a USD
    // invoice was shown their sum in one arbitrary unit. invoices.currency is
    // per-row and an invoice keeps its OWN historical unit, so mixed sets are
    // real. The portal refuses the same operation.
    test('REGRESSION: never merges different currencies into one total', () {
      final totals = outstandingByCurrency([
        inv('KES', 3000),
        inv('USD', 20),
      ]);
      expect(totals.length, 2);
      expect(totals['KES'], 3000);
      expect(totals['USD'], 20);
      // The cross-currency sum must not exist anywhere.
      expect(totals.values.contains(3020.0), isFalse);
    });

    test('sums the balances that ARE in the same currency', () {
      final totals = outstandingByCurrency([
        inv('KES', 1000),
        inv('KES', 250),
      ]);
      expect(totals, {'KES': 1250});
    });

    test('normalises the code and orders the output stably', () {
      final totals = outstandingByCurrency([
        inv('usd', 5),
        inv('KES', 1),
        inv(' ngn ', 2),
      ]);
      expect(totals.keys.toList(), ['KES', 'NGN', 'USD']);
    });

    test('treats a blank code as the schema default rather than a new unit', () {
      expect(outstandingByCurrency([inv('', 10)]), {'KES': 10});
    });

    test('is empty for no invoices', () {
      expect(outstandingByCurrency([]), isEmpty);
    });
  });
}
