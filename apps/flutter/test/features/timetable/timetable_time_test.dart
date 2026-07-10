// test/features/timetable/timetable_time_test.dart
//
// Locks in the fix for the "1970-…" time column: the backend's Postgres
// time(6) columns serialize as full ISO datetime strings anchored to
// 1970-01-01 UTC, and the screen must render the UTC HH:mm — never the date,
// and never a device-timezone-shifted hour.

import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/features/timetable/timetable_time.dart';

void main() {
  group('formatTimetableTime', () {
    test('formats the real backend shape (1970-anchored ISO UTC) as HH:mm',
        () {
      expect(formatTimetableTime('1970-01-01T08:00:00.000Z'), '08:00');
      expect(formatTimetableTime('1970-01-01T14:45:30.000Z'), '14:45');
    });

    test('uses UTC hours/minutes — device timezone never shifts the slot',
        () {
      // Whatever local zone the test runs in, a Z-suffixed instant must
      // render its UTC wall-clock time.
      final rendered = formatTimetableTime('1970-01-01T23:30:00.000Z');
      expect(rendered, '23:30');
    });

    test('normalises an explicit offset to UTC', () {
      expect(formatTimetableTime('1970-01-01T11:30:00+03:00'), '08:30');
    });

    test('passes through bare HH:MM and HH:MM:SS values', () {
      expect(formatTimetableTime('08:45'), '08:45');
      expect(formatTimetableTime('08:45:00'), '08:45');
      expect(formatTimetableTime('9:05'), '09:05');
    });

    test('is defensive about null/empty/garbage', () {
      expect(formatTimetableTime(null), '');
      expect(formatTimetableTime(''), '');
      expect(formatTimetableTime('   '), '');
      expect(formatTimetableTime('soon'), 'soon');
    });
  });
}
