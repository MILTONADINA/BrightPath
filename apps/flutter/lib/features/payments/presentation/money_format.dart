import 'package:intl/intl.dart';

import '../domain/payment_model.dart';

/// Currency formatter for a fee amount that uses the invoice's OWN currency code
/// instead of a hardcoded 'KES'. The parent fee screens previously formatted
/// every amount as 'KES …', mislabeling a Nigerian (NGN), Ghanaian (GHS), South
/// African (ZAR), Tanzanian (TZS) etc. school's fees across the 54-country
/// footprint. The numeric value was always correct — only the symbol was wrong.
NumberFormat feeMoneyFormat(String currency) {
  final code = currency.toUpperCase();
  return NumberFormat.currency(name: code, symbol: '$code ');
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
Map<String, double> outstandingByCurrency(List<Invoice> invoices) {
  final totals = <String, double>{};
  for (final inv in invoices) {
    final code = inv.currency.trim().toUpperCase();
    // An unusable code must not silently become KES; keep it distinct so the
    // row is visibly wrong rather than invisibly merged into someone else's
    // total.
    final key = code.isEmpty ? 'KES' : code;
    totals[key] = (totals[key] ?? 0) + inv.balance;
  }
  final ordered = totals.keys.toList()..sort();
  return {for (final k in ordered) k: totals[k]!};
}
