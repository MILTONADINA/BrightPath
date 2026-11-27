// Feature 14 FR-004 (BP-BLUEPRINT-0032-001): exact money across surfaces.
//
// The backend serializes Prisma `@db.Decimal` as a JSON string. This type
// keeps that string byte-identical together with its ISO 4217 currency, does
// all arithmetic on BigInt minor units, never parses through `double`, and
// refuses to combine different currencies (a versioned conversion is a
// separate, explicit server step). A country default never reinterprets a
// stored currency.

import '../../features/payments/domain/fixed_scale_money.dart';

/// Stable error code shared with the backend policy helper.
const String currencyMixRejectedCode = 'CURRENCY_MIX_REJECTED';

final RegExp _decimalString = RegExp(r'^-?(0|[1-9]\d*)(\.\d+)?$');
final RegExp _currencyCode = RegExp(r'^[A-Z]{3}$');

/// Raised when two amounts of different currencies would be combined.
class CurrencyMixRejected implements Exception {
  const CurrencyMixRejected(this.left, this.right);

  final String left;
  final String right;
  String get code => currencyMixRejectedCode;

  @override
  String toString() => '$currencyMixRejectedCode: $left vs $right';
}

/// An exact amount and its currency, as stored by the server.
class ExactMoney {
  ExactMoney._(this.amount, this.currency);

  /// Parse a wire value. Only a Decimal *string* is accepted: a JSON number
  /// has already been through IEEE-754 and may have lost its exact value.
  factory ExactMoney.parse({
    required Object? amount,
    required Object? currency,
  }) {
    if (amount is! String || !_decimalString.hasMatch(amount)) {
      throw const FormatException('amount must be a decimal string');
    }
    if (currency is! String || !_currencyCode.hasMatch(currency)) {
      throw const FormatException('currency must be an ISO 4217 code');
    }
    return ExactMoney._(amount, currency);
  }

  /// Parse `{amount, currency}` from a JSON map (field names configurable).
  factory ExactMoney.fromJson(
    Map<String, Object?> json, {
    String amountField = 'amount',
    String currencyField = 'currency',
  }) => ExactMoney.parse(
    amount: json[amountField],
    currency: json[currencyField],
  );

  /// The exact Decimal string as received; round-trips byte-identically.
  final String amount;

  /// ISO 4217 code; never replaced by a country or tenant default.
  final String currency;

  Map<String, String> toJson() => {'amount': amount, 'currency': currency};

  /// Number of fractional digits in the stored string.
  int get scale {
    final dot = amount.indexOf('.');
    return dot < 0 ? 0 : amount.length - dot - 1;
  }

  /// Exact minor units at [targetScale] (must not drop non-zero digits).
  BigInt unitsAt(int targetScale) {
    if (targetScale < scale) {
      final fraction = amount.substring(amount.indexOf('.') + 1);
      if (fraction.substring(targetScale).replaceAll('0', '').isNotEmpty) {
        throw FormatException(
          'amount $amount needs more than $targetScale places',
        );
      }
    }
    final negative = amount.startsWith('-');
    final body = negative ? amount.substring(1) : amount;
    final parts = body.split('.');
    final fraction = parts.length > 1 ? parts[1] : '';
    final padded = fraction.length >= targetScale
        ? fraction.substring(0, targetScale)
        : fraction.padRight(targetScale, '0');
    final units = BigInt.parse('${parts[0]}$padded');
    return negative ? -units : units;
  }

  /// Scale-2 integer units through the existing payments parser (string
  /// input only, so no double conversion happens).
  int toScale2Units({String field = 'amount'}) =>
      parseScale2Money(amount, field: field);

  /// The currency to display: always the stored one.
  String displayCurrency(String countryDefaultCurrency) => currency;

  /// Exact sum; throws [CurrencyMixRejected] when currencies differ.
  ExactMoney operator +(ExactMoney other) => sumExactMoney([this, other]);

  /// Exact difference; throws [CurrencyMixRejected] when currencies differ.
  ExactMoney operator -(ExactMoney other) {
    _requireSameCurrency(this, other);
    final s = scale > other.scale ? scale : other.scale;
    return ExactMoney._(_fromUnits(unitsAt(s) - other.unitsAt(s), s), currency);
  }

  /// Exact comparison within one currency.
  int compareTo(ExactMoney other) {
    _requireSameCurrency(this, other);
    final s = scale > other.scale ? scale : other.scale;
    return unitsAt(s).compareTo(other.unitsAt(s));
  }

  @override
  bool operator ==(Object other) =>
      other is ExactMoney &&
      other.amount == amount &&
      other.currency == currency;

  @override
  int get hashCode => Object.hash(amount, currency);

  @override
  String toString() => '$amount $currency';
}

/// Exact sum of one-currency amounts at the widest scale present.
ExactMoney sumExactMoney(List<ExactMoney> items) {
  if (items.isEmpty) throw ArgumentError('cannot sum an empty list');
  final first = items.first;
  for (final item in items.skip(1)) {
    _requireSameCurrency(first, item);
  }
  var s = 0;
  for (final item in items) {
    if (item.scale > s) s = item.scale;
  }
  var total = BigInt.zero;
  for (final item in items) {
    total += item.unitsAt(s);
  }
  return ExactMoney._(_fromUnits(total, s), first.currency);
}

void _requireSameCurrency(ExactMoney a, ExactMoney b) {
  if (a.currency != b.currency) {
    throw CurrencyMixRejected(a.currency, b.currency);
  }
}

String _fromUnits(BigInt value, int scale) {
  final negative = value.isNegative;
  final digits = (negative ? -value : value).toString().padLeft(scale + 1, '0');
  final whole = digits.substring(0, digits.length - scale);
  final fraction = scale > 0 ? digits.substring(digits.length - scale) : '';
  final text = fraction.isEmpty ? whole : '$whole.$fraction';
  return negative ? '-$text' : text;
}
