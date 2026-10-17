// R47: the parent fee screens hardcoded a 'KES' symbol, mislabeling every
// non-KES tenant's fees across the 54-country footprint. feeMoneyFormat uses the
// invoice's own currency code.

import 'package:brightpath/features/payments/domain/payment_model.dart';
import 'package:brightpath/features/payments/presentation/money_format.dart';
import 'package:test/test.dart';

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

    test('TZS invoice cents remain visible despite CLDR cash digits', () {
      expect(feeMoneyFormat('TZS').format(100.50), contains('100.50'));
      expect(formatFeeMoneyScale2('TZS', 10050), contains('100.50'));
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
      expect(totals['KES'], 300000);
      expect(totals['USD'], 2000);
      // The cross-currency sum must not exist anywhere.
      expect(totals.values.contains(302000), isFalse);
    });

    test('sums the balances that ARE in the same currency', () {
      final totals = outstandingByCurrency([
        inv('KES', 1000),
        inv('KES', 250),
      ]);
      expect(totals, {'KES': 125000});
    });

    test('normalises the code and orders the output stably', () {
      final totals = outstandingByCurrency([
        inv('usd', 5),
        inv('KES', 1),
        inv(' ngn ', 2),
      ]);
      expect(totals.keys.toList(), ['KES', 'NGN', 'USD']);
    });

    test('rejects a blank row currency instead of inventing KES', () {
      expect(
        () => outstandingByCurrency([inv('', 10)]),
        throwsFormatException,
      );
    });

    test('is empty for no invoices', () {
      expect(outstandingByCurrency([]), isEmpty);
    });

    test('sums the backend page cap without losing Decimal cents', () {
      final totals = outstandingByCurrency(
        List.generate(100, (_) => inv('KES', 9999999999999.99)),
      );

      expect(totals['KES'], 99999999999999900);
      expect(
        formatFeeMoneyScale2('KES', totals['KES']!),
        'KES 999,999,999,999,999.00',
      );
    });
  });
}
