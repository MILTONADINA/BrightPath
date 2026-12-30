import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';

const _arabicIndicDigits = '٠١٢٣٤٥٦٧٨٩';
const _easternArabicDigits = '۰۱۲۳۴۵۶۷۸۹';
const _asciiDigits = '0123456789';
const _decimalSeparators = {'.', ',', '٫'};

String _asciiDigit(String character) {
  final arabicIndex = _arabicIndicDigits.indexOf(character);
  if (arabicIndex >= 0) return _asciiDigits[arabicIndex];
  final easternIndex = _easternArabicDigits.indexOf(character);
  if (easternIndex >= 0) return _asciiDigits[easternIndex];
  return character;
}

/// Converts supported locale-native digits and decimal separators to the
/// canonical decimal representation used by the API.
String normalizeLocalizedDecimal(String value) {
  final output = StringBuffer();
  for (final rune in value.trim().runes) {
    final character = String.fromCharCode(rune);
    output.write(
      _decimalSeparators.contains(character) ? '.' : _asciiDigit(character),
    );
  }
  return output.toString();
}

num? parseLocalizedDecimal(String? value) {
  final normalized = normalizeLocalizedDecimal(value ?? '');
  if (!RegExp(r'^\d+(?:\.\d+)?$').hasMatch(normalized)) return null;
  return num.tryParse(normalized);
}

String formatLocalizedDecimal(
  num value,
  Locale locale, {
  int maximumFractionDigits = 2,
}) {
  final fraction = List.filled(maximumFractionDigits, '#').join();
  final pattern = fraction.isEmpty ? '0' : '0.$fraction';
  return NumberFormat(pattern, locale.toLanguageTag()).format(value);
}

/// Allows positive decimal input with locale-native digits and `.`, `,`, or
/// Arabic `٫` separators. Invalid edits are rejected as a whole, so letters,
/// repeated separators, and excess precision never leak into the model.
class LocalizedDecimalInputFormatter extends TextInputFormatter {
  final int maximumFractionDigits;

  const LocalizedDecimalInputFormatter({this.maximumFractionDigits = 2});

  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    if (_isValidEdit(newValue.text)) return newValue;
    return oldValue;
  }

  bool _isValidEdit(String value) {
    if (value.isEmpty) return true;
    var separators = 0;
    var fractionDigits = 0;
    var afterSeparator = false;
    for (final rune in value.runes) {
      final character = String.fromCharCode(rune);
      if (_decimalSeparators.contains(character)) {
        separators++;
        if (separators > 1) return false;
        afterSeparator = true;
        continue;
      }
      if (!RegExp(r'^\d$', unicode: true).hasMatch(_asciiDigit(character))) {
        return false;
      }
      if (afterSeparator && ++fractionDigits > maximumFractionDigits) {
        return false;
      }
    }
    return true;
  }
}
