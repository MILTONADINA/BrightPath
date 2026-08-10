import 'package:intl/intl.dart';

/// Currency formatter for a fee amount that uses the invoice's OWN currency code
/// instead of a hardcoded 'KES'. The parent fee screens previously formatted
/// every amount as 'KES …', mislabeling a Nigerian (NGN), Ghanaian (GHS), South
/// African (ZAR), Tanzanian (TZS) etc. school's fees across the 54-country
/// footprint. The numeric value was always correct — only the symbol was wrong.
NumberFormat feeMoneyFormat(String currency) {
  final code = currency.toUpperCase();
  return NumberFormat.currency(name: code, symbol: '$code ');
}
