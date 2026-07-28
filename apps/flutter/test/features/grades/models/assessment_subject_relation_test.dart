// This model is pure Dart; use the VM runner so the regression remains
// executable where Flutter's test harness cannot open a loopback socket.
// ignore: depend_on_referenced_packages
import 'package:test/test.dart';

import 'package:brightpath/features/grades/models/grade_entry.dart';

void main() {
  test('assessment list rows resolve the nested subject relation', () {
    final assessment = AssessmentInfo.fromJson({
      'id': 'assessment-1',
      'name': 'Midterm',
      'max_marks': 50,
      'subject_id': 'subject-1',
      'subjects': {'name': 'Mathematics'},
    });

    expect(assessment.subjectName, 'Mathematics');
  });
}
