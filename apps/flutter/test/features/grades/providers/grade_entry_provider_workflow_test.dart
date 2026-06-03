import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';

void main() {
  group('Grade entry workflow - updateRemarks', () {
    test('setting remarks does not affect marks or letter grade', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Alice',
        maxMarks: 100,
        marksObtained: 85,
        letterGrade: 'B',
      );

      // Simulate what GradeEntryNotifier.updateRemarks does
      entry.remarks = 'Excellent improvement this term';

      expect(entry.remarks, 'Excellent improvement this term');
      expect(entry.marksObtained, 85);
      expect(entry.letterGrade, 'B');
    });

    test('setting remarks to null clears them', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Alice',
        maxMarks: 100,
        remarks: 'Some remark',
      );

      entry.remarks = null;

      expect(entry.remarks, isNull);
    });
  });

  group('Grade entry workflow - filledCount logic', () {
    test('counts only entries with non-null marks', () {
      final entries = [
        GradeEntryModel(studentId: 's-1', studentName: 'A', maxMarks: 100, marksObtained: 80),
        GradeEntryModel(studentId: 's-2', studentName: 'B', maxMarks: 100),
        GradeEntryModel(studentId: 's-3', studentName: 'C', maxMarks: 100, marksObtained: 65),
        GradeEntryModel(studentId: 's-4', studentName: 'D', maxMarks: 100),
      ];

      // This is the same logic as GradeEntryState.filledCount
      final filledCount = entries.where((e) => e.marksObtained != null).length;

      expect(filledCount, 2);
    });

    test('filledCount is zero when no marks entered', () {
      final entries = [
        GradeEntryModel(studentId: 's-1', studentName: 'A', maxMarks: 100),
        GradeEntryModel(studentId: 's-2', studentName: 'B', maxMarks: 100),
      ];

      final filledCount = entries.where((e) => e.marksObtained != null).length;
      expect(filledCount, 0);
    });
  });

  group('Grade entry workflow - toJson for bulk upsert', () {
    test('produces correct payload shape for API', () {
      final entries = [
        GradeEntryModel(
          studentId: 's-1',
          studentName: 'Alice',
          maxMarks: 50,
          marksObtained: 45,
          letterGrade: 'A',
          remarks: 'Top of class',
        ),
        GradeEntryModel(
          studentId: 's-2',
          studentName: 'Bob',
          maxMarks: 50,
          marksObtained: 30,
          letterGrade: 'D',
        ),
      ];

      final payload = {
        'assessment_id': 'assess-1',
        'class_id': 'class-1',
        'tenant_id': 'tenant-1',
        'grades': entries.map((e) => e.toJson()).toList(),
      };

      expect(payload['assessment_id'], 'assess-1');
      expect(payload['tenant_id'], 'tenant-1');

      final grades = payload['grades'] as List;
      expect(grades.length, 2);
      expect((grades[0] as Map)['student_id'], 's-1');
      expect((grades[0] as Map)['marks_obtained'], 45);
      expect((grades[1] as Map)['letter_grade'], 'D');
    });
  });
}
