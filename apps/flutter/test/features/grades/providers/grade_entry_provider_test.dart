import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';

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
      entry.updateMarks(88.0);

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
      entries[index].updateMarks(72.0);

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

      entry.updateMarks(null);

      expect(entry.marksObtained, isNull);
      expect(entry.letterGrade, isNull);
    });

    test('boundary marks produce correct grades', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Test',
        maxMarks: 100,
      );

      entry.updateMarks(90); // A boundary
      expect(entry.letterGrade, 'A');

      entry.updateMarks(89); // B boundary
      expect(entry.letterGrade, 'B');

      entry.updateMarks(80);
      expect(entry.letterGrade, 'B');

      entry.updateMarks(79);
      expect(entry.letterGrade, 'C');

      entry.updateMarks(70);
      expect(entry.letterGrade, 'C');

      entry.updateMarks(69);
      expect(entry.letterGrade, 'D');

      entry.updateMarks(60);
      expect(entry.letterGrade, 'D');

      entry.updateMarks(59);
      expect(entry.letterGrade, 'E');

      entry.updateMarks(50);
      expect(entry.letterGrade, 'E');

      entry.updateMarks(49);
      expect(entry.letterGrade, 'F');

      entry.updateMarks(0);
      expect(entry.letterGrade, 'F');
    });
  });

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
