import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/models/grade_scale.dart';

void main() {
  group('GradeEntryModel copyWith and updateMarks', () {
    test('copyWith preserves unchanged fields', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Alice Mwangi',
        admissionNumber: 'ADM001',
        maxMarks: 100,
        marksObtained: 85,
        letterGrade: 'B',
        remarks: 'Good work',
      );

      final updated = entry.copyWith(remarks: 'Excellent');

      expect(updated.studentId, 's-1');
      expect(updated.studentName, 'Alice Mwangi');
      expect(updated.admissionNumber, 'ADM001');
      expect(updated.maxMarks, 100);
      expect(updated.marksObtained, 85);
      expect(updated.letterGrade, 'B');
      expect(updated.remarks, 'Excellent');
    });

    test('copyWith overrides specified fields', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Alice Mwangi',
        maxMarks: 100,
      );

      final updated = entry.copyWith(
        marksObtained: 72,
        letterGrade: 'C',
        maxMarks: 200,
      );

      expect(updated.marksObtained, 72);
      expect(updated.letterGrade, 'C');
      expect(updated.maxMarks, 200);
      expect(updated.studentName, 'Alice Mwangi');
    });

    test('updateMarks sets marks and recalculates letter grade', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Bob',
        maxMarks: 100,
      );

      entry.updateMarks(92, scale: defaultGradeScaleBands);

      expect(entry.marksObtained, 92);
      expect(entry.letterGrade, 'A');
    });

    test('updateMarks with null clears letter grade', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Bob',
        maxMarks: 100,
        marksObtained: 85,
        letterGrade: 'B',
      );

      entry.updateMarks(null, scale: defaultGradeScaleBands);

      expect(entry.marksObtained, isNull);
      expect(entry.letterGrade, isNull);
    });
  });
}
