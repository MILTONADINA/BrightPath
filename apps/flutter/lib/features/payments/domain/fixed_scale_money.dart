/// Parses a database `DECIMAL(*,2)` JSON value into exact scale-2 units.
///
/// Prisma serializes Decimal as a string. Silently treating malformed money as
/// zero turns a broken response into "paid" or "no fees", so invalid values are
/// rejected and flow to the screen's retry state.
int parseScale2Money(Object? value, {required String field}) {
  final raw = switch (value) {
    final String text => text.trim(),
    final num number when number.isFinite => number.toString(),
    _ => '',
  };
  final match = RegExp(r'^(-?)(\d+)(?:\.(\d{1,2}))?$').firstMatch(raw);
  if (match == null) throw FormatException('Invalid $field money value');
  final whole = int.tryParse(match.group(2)!);
  if (whole == null) throw FormatException('Invalid $field money value');
  final fraction = (match.group(3) ?? '').padRight(2, '0');
  final units = whole * 100 + int.parse(fraction);
  return match.group(1) == '-' ? -units : units;
}

/// Compatibility conversion for manually-constructed model fixtures. API
/// models always carry the exact units parsed from the Decimal string.
int scale2MoneyFromNum(num value) => parseScale2Money(
      value.toStringAsFixed(2),
      field: 'constructed',
    );
