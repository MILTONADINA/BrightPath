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
String formatAttendanceDate(
  DateTime date,
  Locale locale,
) =>
    DateFormat.yMMMd(locale.toLanguageTag()).format(date);
