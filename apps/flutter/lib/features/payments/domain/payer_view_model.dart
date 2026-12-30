import 'package:intl/intl.dart';

/// FR-021 (BP-PAYMENT-ACCESSIBLE-UX-001): what the payer sees, decided from the
/// server record alone.
///
/// - The amount is the wire decimal string with its wire currency. Digits are
///   grouped as text; the value is never parsed to a double and never rounded.
/// - The wire response has no ledger settlement fact id, so "settled" is never
///   claimed: a `settled` state stays reconciliation pending.
/// - A timeout, lost response or offline state is reconciliation pending, never
///   paid and never failed.
/// - No timing, hardship, overdue or history field is read.
enum PayerOutcomeKind { reconciliationPending, waiting, failed, unknown }

enum PayerTransport { ok, timeout, lostResponse, offline }

/// The only fields of the provider-intent response this view reads.
class PayerIntentRecord {
  const PayerIntentRecord({
    required this.state,
    required this.reservedAmount,
    required this.currency,
  });

  final String state;
  final String reservedAmount;
  final String currency;
}

/// Thrown by a [PayerIntentSource] when no response arrived, so the outcome of
/// the payment is unknown to this device.
class PayerTransportException implements Exception {
  const PayerTransportException(this.condition);

  final PayerTransport condition;
}

/// Read-only source of one provider intent (GET /payments/intents/{id}). There
/// is no initiate or retry-charge method on purpose.
abstract interface class PayerIntentSource {
  Future<PayerIntentRecord> read(String intentId);
}

class PayerView {
  const PayerView({
    required this.kind,
    this.amountText,
    this.amountSpoken,
    this.amountUnavailable = false,
  });

  final PayerOutcomeKind kind;

  /// Null until a server record was read; null also marks a malformed amount.
  final String? amountText;
  final String? amountSpoken;

  /// A record was read but its amount or currency is not an exact value.
  final bool amountUnavailable;
}

final RegExp _decimal = RegExp(r'^(\d{1,18})(?:\.(\d{1,6}))?$');
final RegExp _currency = RegExp(r'^[A-Z]{3}$');

/// "KES 1,500.00": currency code, then digits grouped for [locale].
String? formatExactAmount(String amount, String currency, String locale) {
  final match = _decimal.firstMatch(amount.trim());
  if (match == null || !_currency.hasMatch(currency)) return null;
  final symbols = NumberFormat.decimalPattern(locale).symbols;
  final whole = match.group(1)!.replaceAllMapped(
        RegExp(r'\B(?=(\d{3})+(?!\d))'),
        (_) => symbols.GROUP_SEP,
      );
  final fraction = match.group(2);
  return fraction == null
      ? '$currency $whole'
      : '$currency $whole${symbols.DECIMAL_SEP}$fraction';
}

PayerOutcomeKind _kindOf(PayerIntentRecord? record, PayerTransport transport) {
  if (transport != PayerTransport.ok) return PayerOutcomeKind.reconciliationPending;
  return switch (record?.state) {
    'indeterminate' || 'settled' => PayerOutcomeKind.reconciliationPending,
    'reserved' => PayerOutcomeKind.waiting,
    'failed' => PayerOutcomeKind.failed,
    _ => PayerOutcomeKind.unknown,
  };
}

PayerView buildPayerView(
  PayerIntentRecord? record,
  PayerTransport transport,
  String locale,
) {
  final kind = _kindOf(record, transport);
  if (record == null) return PayerView(kind: kind);
  final text = formatExactAmount(record.reservedAmount, record.currency, locale);
  if (text == null) return PayerView(kind: kind, amountUnavailable: true);
  final spoken = '${record.reservedAmount.trim()} ${record.currency.split('').join(' ')}';
  return PayerView(kind: kind, amountText: text, amountSpoken: spoken);
}
