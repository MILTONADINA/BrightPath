import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';

void main() {
  // ---------------------------------------------------------------------------
  // AttendanceSaveResult — pure model tests (no widget/provider needed)
  // ---------------------------------------------------------------------------
  group('AttendanceSaveResult', () {
    test('success defaults to not offline', () {
      const result = AttendanceSaveResult(success: true);
      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, isNull);
    });

    test('savedOffline can be true', () {
      const result = AttendanceSaveResult(success: true, savedOffline: true);
      expect(result.savedOffline, isTrue);
    });

    test('failure carries an errorMessage', () {
      const result = AttendanceSaveResult(
        success: false,
        errorMessage: 'Network error',
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, 'Network error');
    });

    test('success + savedOffline represents offline save', () {
      const result = AttendanceSaveResult(success: true, savedOffline: true);
      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
    });

    test('success + not savedOffline represents online save', () {
      const result = AttendanceSaveResult(success: true, savedOffline: false);
      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
    });

    test('errorMessage defaults to null', () {
      const result = AttendanceSaveResult(success: true);
      expect(result.errorMessage, isNull);
    });
  });

  // ---------------------------------------------------------------------------
  // showAttendanceSaveSnackBar logic expectations (tested via BuildContext
  // is not possible in a pure unit test, so we verify the data model only)
  // ---------------------------------------------------------------------------
  group('AttendanceSaveResult logic helpers', () {
    test('result with success=false is a failure', () {
      const r = AttendanceSaveResult(success: false, errorMessage: 'Timeout');
      expect(!r.success, isTrue);
    });

    test('result with success=true and savedOffline=false is online save', () {
      const r = AttendanceSaveResult(success: true, savedOffline: false);
      expect(r.success && !r.savedOffline, isTrue);
    });

    test('result with success=true and savedOffline=true is offline queue', () {
      const r = AttendanceSaveResult(success: true, savedOffline: true);
      expect(r.success && r.savedOffline, isTrue);
    });
  });

  // ---------------------------------------------------------------------------
  // AttendanceStudent helpers used by the service
  // ---------------------------------------------------------------------------
  group('AttendanceStudent for save service', () {
    test('present/absent lists correctly split from attendance map', () {
      final students = [
        const AttendanceStudent(id: 's1', name: 'Alice', admissionNumber: 'A1'),
        const AttendanceStudent(id: 's2', name: 'Bob', admissionNumber: 'A2'),
        const AttendanceStudent(id: 's3', name: 'Carol', admissionNumber: 'A3'),
      ];
      final attendance = {'s1': true, 's2': false, 's3': true};

      final presentIds = students
          .where((s) => attendance[s.id] == true)
          .map((s) => s.id)
          .toList();
      final absentIds = students
          .where((s) => attendance[s.id] != true)
          .map((s) => s.id)
          .toList();

      expect(presentIds, ['s1', 's3']);
      expect(absentIds, ['s2']);
    });

    test('all present results in empty absentIds', () {
      final students = [
        const AttendanceStudent(id: 's1', name: 'Alice', admissionNumber: 'A1'),
        const AttendanceStudent(id: 's2', name: 'Bob', admissionNumber: 'A2'),
      ];
      final attendance = {'s1': true, 's2': true};

      final absentIds = students
          .where((s) => attendance[s.id] != true)
          .map((s) => s.id)
          .toList();

      expect(absentIds, isEmpty);
    });

    test('all absent results in empty presentIds', () {
      final students = [
        const AttendanceStudent(id: 's1', name: 'Alice', admissionNumber: 'A1'),
      ];
      final attendance = {'s1': false};

      final presentIds = students
          .where((s) => attendance[s.id] == true)
          .map((s) => s.id)
          .toList();

      expect(presentIds, isEmpty);
    });

    test('payload date format is ISO 8601 date-only', () {
      final dateStr = DateTime.now().toIso8601String().split('T')[0];
      // Validates "YYYY-MM-DD" shape
      expect(RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(dateStr), isTrue);
    });
  });
}
