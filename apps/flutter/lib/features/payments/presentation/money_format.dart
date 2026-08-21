import 'package:intl/intl.dart';

import '../domain/payment_model.dart';

/// Currency formatter for a fee amount that uses the invoice's OWN currency code
/// instead of a hardcoded 'KES'. The parent fee screens previously formatted
/// every amount as 'KES …', mislabeling a Nigerian (NGN), Ghanaian (GHS), South
/// African (ZAR), Tanzanian (TZS) etc. school's fees across the 54-country
/// footprint. The numeric value was always correct — only the symbol was wrong.
NumberFormat feeMoneyFormat(String currency) {
  final code = currency.toUpperCase();
  // Invoice/payment columns are DECIMAL(*,2), and Stripe uses two decimal
  // places for KES/TZS even though CLDR marks TZS as a zero-decimal cash unit.
  return NumberFormat.currency(name: code, symbol: '$code ', decimalDigits: 2);
}

/// Formats exact database scale-2 units without dividing a large aggregate
/// through IEEE-754. This keeps the final cents stable at the 100-row API cap.
String formatFeeMoneyScale2(String currency, int units) {
  final code = currency.trim().toUpperCase();
  final key = code.isEmpty ? 'KES' : code;
  final negative = units < 0;
  final magnitude = units.abs();
  final whole = NumberFormat.decimalPattern().format(magnitude ~/ 100);
  final fraction = (magnitude % 100).toString().padLeft(2, '0');
  return '$key ${negative ? '-' : ''}$whole.$fraction';
}

/// Outstanding balances grouped by the currency each invoice is actually in.
///
/// The fee-balance header used to `fold` every invoice's balance into ONE
/// number and then label it with `invoices.first.currency` — so a family with
/// a KES invoice and a USD invoice was shown their sum under whichever unit
/// happened to sort first. `invoices.currency` is per-row (`VARCHAR(3)
/// DEFAULT 'KES'`) and an invoice keeps its OWN historical unit even after the
/// tenant changes currency, so mixed sets are real rather than hypothetical.
///
/// The portal refuses the same operation (`resolveFeeAggregateCurrency` returns
/// `mixed`); this is the Dart counterpart. Returns an entry per distinct
/// currency, ordered by code so the display is stable between rebuilds.
Map<String, int> outstandingByCurrency(List<Invoice> invoices) {
  final totals = <String, int>{};
  for (final inv in invoices) {
    final code = inv.currency.trim().toUpperCase();
    if (!RegExp(r'^[A-Z]{3}$').hasMatch(code)) {
      throw const FormatException('Invoice currency is unavailable');
    }
    totals[code] = (totals[code] ?? 0) + inv.balanceScale2;
  }
  final ordered = totals.keys.toList()..sort();
  return {for (final k in ordered) k: totals[k]!};
}
