// R47: the parent fee screens hardcoded a 'KES' symbol, mislabeling every
// non-KES tenant's fees across the 54-country footprint. feeMoneyFormat uses the
// invoice's own currency code.

import 'package:flutter_test/flutter_test.dart';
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
  });
}
