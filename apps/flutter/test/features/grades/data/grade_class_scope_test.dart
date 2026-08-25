import 'package:brightpath/features/grades/data/grade_class_scope.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  final rows = <Map<String, dynamic>>[
    {'id': 'assigned'},
    {'id': 'unassigned'},
    {'id': 'unknown'},
  ];

  test('teacher picker uses exact grade scope, not attendance scope', () {
    expect(
      gradeEntryClasses(rows, const ['teacher'], const {'assigned'})
          .map((row) => row['id'])
          .toList(),
      ['assigned'],
    );
  });

  test('privileged grade roles retain the tenant-wide class list', () {
    for (final role in const ['admin', 'exam_officer', 'hod', 'hod_tvet']) {
      expect(
        gradeEntryClasses(rows, [role], const {})
            .map((row) => row['id'])
            .toList(),
        ['assigned', 'unassigned', 'unknown'],
        reason: '$role has a backend grade-write bypass',
      );
    }
  });

  test('an implied privileged role also disables assignment filtering', () {
    expect(
      gradeEntryClasses(rows, const ['teacher', 'principal'], const {})
          .map((row) => row['id'])
          .toList(),
      ['assigned', 'unassigned', 'unknown'],
    );
  });
}
