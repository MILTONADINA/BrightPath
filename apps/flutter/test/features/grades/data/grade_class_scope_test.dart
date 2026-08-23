import 'package:brightpath/core/offline/attendance_class_scope.dart';
import 'package:brightpath/features/grades/data/grade_class_scope.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  final rows = <Map<String, dynamic>>[
    {'id': 'assigned', attendanceMarkableKey: true},
    {'id': 'unassigned', attendanceMarkableKey: false},
    // A legacy/pre-marker cache is deliberately fail-open: absence of proof
    // must not hide work the backend might accept.
    {'id': 'unknown'},
  ];

  test('teacher grade picker excludes classes proven outside assignment scope',
      () {
    expect(
      gradeEntryClasses(rows, const ['teacher'])
          .map((row) => row['id'])
          .toList(),
      ['assigned', 'unknown'],
    );
  });

  test('privileged grade roles retain the tenant-wide class list', () {
    for (final role in const ['admin', 'exam_officer', 'hod', 'hod_tvet']) {
      expect(
        gradeEntryClasses(rows, [role]).map((row) => row['id']).toList(),
        ['assigned', 'unassigned', 'unknown'],
        reason: '$role has a backend grade-write bypass',
      );
    }
  });

  test('an implied privileged role also disables assignment filtering', () {
    expect(
      gradeEntryClasses(rows, const ['teacher', 'principal'])
          .map((row) => row['id'])
          .toList(),
      ['assigned', 'unassigned', 'unknown'],
    );
  });
}
