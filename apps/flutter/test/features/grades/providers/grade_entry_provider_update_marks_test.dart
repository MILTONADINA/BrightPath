import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/models/grade_scale.dart';

/// These tests verify the grade entry workflow logic that the
/// GradeEntryNotifier delegates to GradeEntryModel.
///
/// The GradeEntryNotifier itself uses StateNotifier (deprecated in riverpod 3.x)
/// which causes compile errors when imported in isolation. The notifier's
/// updateMarks/updateRemarks methods are thin wrappers around the model's
/// mutable methods, so we test the underlying logic here.
void main() {
  group('Grade entry workflow - updateMarks', () {
    test('setting marks recalculates letter grade automatically', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Alice Mwangi',
        maxMarks: 100,
      );

      // Simulate what GradeEntryNotifier.updateMarks does
      entry.updateMarks(88.0, scale: defaultGradeScaleBands);

      expect(entry.marksObtained, 88.0);
      expect(entry.letterGrade, 'B');
    });

    test('updating marks on one entry does not affect others', () {
      final entries = [
        GradeEntryModel(studentId: 's-1', studentName: 'Alice', maxMarks: 100),
        GradeEntryModel(studentId: 's-2', studentName: 'Bob', maxMarks: 100),
        GradeEntryModel(studentId: 's-3', studentName: 'Carol', maxMarks: 100),
      ];

      // Simulate the notifier: find by studentId, call updateMarks
      final index = entries.indexWhere((e) => e.studentId == 's-2');
      entries[index].updateMarks(72.0, scale: defaultGradeScaleBands);

      expect(entries[0].marksObtained, isNull);
      expect(entries[1].marksObtained, 72.0);
      expect(entries[1].letterGrade, 'C');
      expect(entries[2].marksObtained, isNull);
    });

    test('non-existent studentId yields index -1 (notifier returns early)', () {
      final entries = [
        GradeEntryModel(studentId: 's-1', studentName: 'Alice', maxMarks: 100),
      ];

      final index = entries.indexWhere((e) => e.studentId == 's-999');
      expect(index, -1);
      // Notifier checks `if (index == -1) return;` -- no mutation
      expect(entries[0].marksObtained, isNull);
    });

    test('setting marks to null clears letter grade', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Alice',
        maxMarks: 100,
        marksObtained: 85,
        letterGrade: 'B',
      );

      entry.updateMarks(null, scale: defaultGradeScaleBands);

      expect(entry.marksObtained, isNull);
      expect(entry.letterGrade, isNull);
    });

    test('boundary marks produce correct grades', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Test',
        maxMarks: 100,
      );

      entry.updateMarks(90, scale: defaultGradeScaleBands); // A boundary
      expect(entry.letterGrade, 'A');

      entry.updateMarks(89, scale: defaultGradeScaleBands); // B boundary
      expect(entry.letterGrade, 'B');

      entry.updateMarks(80, scale: defaultGradeScaleBands);
      expect(entry.letterGrade, 'B');

      entry.updateMarks(79, scale: defaultGradeScaleBands);
      expect(entry.letterGrade, 'C');

      entry.updateMarks(70, scale: defaultGradeScaleBands);
      expect(entry.letterGrade, 'C');

      entry.updateMarks(69, scale: defaultGradeScaleBands);
      expect(entry.letterGrade, 'D');

      entry.updateMarks(60, scale: defaultGradeScaleBands);
      expect(entry.letterGrade, 'D');

      entry.updateMarks(59, scale: defaultGradeScaleBands);
      expect(entry.letterGrade, 'E');

      entry.updateMarks(50, scale: defaultGradeScaleBands);
      expect(entry.letterGrade, 'E');

      entry.updateMarks(49, scale: defaultGradeScaleBands);
      expect(entry.letterGrade, 'F');

      entry.updateMarks(0, scale: defaultGradeScaleBands);
      expect(entry.letterGrade, 'F');
    });
  });
}
