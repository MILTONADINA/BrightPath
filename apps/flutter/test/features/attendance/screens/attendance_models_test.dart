import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:intl/date_symbol_data_local.dart';

void main() {
  setUpAll(() => initializeDateFormatting('en'));
  // ---------------------------------------------------------------------------
  // AttendanceClassItem
  // ---------------------------------------------------------------------------
  group('AttendanceClassItem', () {
    test('stores all fields correctly', () {
      const item = AttendanceClassItem(
        id: 'class-1',
        name: 'Grade 5A',
        subject: 'Mathematics',
        students: 32,
        time: '08:00 AM',
        marked: false,
      );
      expect(item.id, 'class-1');
      expect(item.name, 'Grade 5A');
      expect(item.subject, 'Mathematics');
      expect(item.students, 32);
      expect(item.time, '08:00 AM');
      expect(item.marked, isFalse);
    });

    test('marked can be true', () {
      const item = AttendanceClassItem(
        id: 'class-2',
        name: 'Grade 4B',
        subject: 'English',
        students: 28,
        time: '10:00 AM',
        marked: true,
      );
      expect(item.marked, isTrue);
    });

    test('two instances with different ids have different ids', () {
      const a = AttendanceClassItem(
        id: 'class-3',
        name: 'Grade 3C',
        subject: 'Science',
        students: 25,
        time: '11:00 AM',
        marked: false,
      );
      const b = AttendanceClassItem(
        id: 'class-4',
        name: 'Grade 3C',
        subject: 'Science',
        students: 25,
        time: '11:00 AM',
        marked: false,
      );
      expect(a.id, 'class-3');
      expect(b.id, 'class-4');
      expect(a.name, b.name);
    });
  });

  // ---------------------------------------------------------------------------
  // AttendanceStudent
  // ---------------------------------------------------------------------------
  group('AttendanceStudent', () {
    test('stores id, name, and admissionNumber', () {
      const student = AttendanceStudent(
        id: 'stu-1',
        name: 'Alice Mwangi',
        admissionNumber: 'ADM-001',
      );
      expect(student.id, 'stu-1');
      expect(student.name, 'Alice Mwangi');
      expect(student.admissionNumber, 'ADM-001');
    });

    test('admissionNumber can be an empty string', () {
      const student = AttendanceStudent(
        id: 'stu-2',
        name: 'Bob Odhiambo',
        admissionNumber: '',
      );
      expect(student.admissionNumber, '');
    });
  });

  // ---------------------------------------------------------------------------
  // formatAttendanceDate
  // ---------------------------------------------------------------------------
  group('formatAttendanceDate', () {
    const locale = Locale('en');

    test('formats January 1 correctly', () {
      final date = DateTime(2024, 1, 1);
      expect(formatAttendanceDate(date, locale), 'Jan 1, 2024');
    });

    test('formats December 31 correctly', () {
      final date = DateTime(2024, 12, 31);
      expect(formatAttendanceDate(date, locale), 'Dec 31, 2024');
    });

    test('formats all 12 months with correct abbreviations', () {
      const months = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ];
      for (var i = 1; i <= 12; i++) {
        final date = DateTime(2025, i, 15);
        final result = formatAttendanceDate(date, locale);
        expect(result, startsWith(months[i - 1]));
      }
    });

    test('includes the year in the output', () {
      final date = DateTime(2026, 4, 15);
      expect(formatAttendanceDate(date, locale), contains('2026'));
    });

    test('single-digit day is not zero-padded', () {
      final date = DateTime(2024, 3, 5);
      final result = formatAttendanceDate(date, locale);
      expect(result, 'Mar 5, 2024');
      expect(result, isNot(contains('05')));
    });

    test('double-digit day renders correctly', () {
      final date = DateTime(2024, 6, 20);
      expect(formatAttendanceDate(date, locale), 'Jun 20, 2024');
    });
  });
}
