/// Data models and helpers shared across attendance feature screens.
library;

import 'package:flutter/widgets.dart';
import 'package:intl/intl.dart';

/// A class/section that appears in the teacher's attendance list.
class AttendanceClassItem {
  final String id;
  final String name;
  final String subject;
  final int students;
  final String time;
  final bool marked;

  const AttendanceClassItem({
    required this.id,
    required this.name,
    required this.subject,
    required this.students,
    required this.time,
    required this.marked,
  });
}

/// A student enrolled in a class, used for marking attendance.
class AttendanceStudent {
  final String id;
  final String name;
  final String admissionNumber;

  const AttendanceStudent({
    required this.id,
    required this.name,
    required this.admissionNumber,
  });
}

/// Formats a date with the ordering, month names, and numerals of the active UI.
///
/// Arabic uses Arabic-Indic digits on every toolchain. intl 0.20.x carries a
/// zero digit for `ar_EG` only, so `DateFormat.useNativeDigitsByDefaultFor('ar',
/// true)` still yields ASCII digits for plain `ar` on SDK 3.44.2; the digits are
/// therefore mapped explicitly.
String formatAttendanceDate(
  DateTime date,
  Locale locale,
) {
  final formatted = DateFormat.yMMMd(locale.toLanguageTag()).format(date);
  return locale.languageCode == 'ar'
      ? _arabicIndicDigits(formatted)
      : formatted;
}

String _arabicIndicDigits(String text) => text.replaceAllMapped(
      RegExp('[0-9]'),
      (match) => String.fromCharCode(0x0660 + int.parse(match[0]!)),
    );
