import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';

void main() {
  group('GradeEntryModel JSON', () {
    test('toJson serializes correctly', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Alice',
        maxMarks: 50,
        marksObtained: 40,
        letterGrade: 'B',
        remarks: 'Well done',
      );

      final json = entry.toJson();

      expect(json['student_id'], 's-1');
      expect(json['marks_obtained'], 40);
      expect(json['max_marks'], 50);
      expect(json['letter_grade'], 'B');
      expect(json['remarks'], 'Well done');
    });

    test('fromJson parses student data correctly', () {
      final json = {
        'student_id': 's-1',
        'student_name': 'Jane Osei',
        'admission_number': 'ADM002',
        'marks_obtained': 75,
        'letter_grade': 'C',
        'remarks': 'Needs improvement',
      };

      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);

      expect(entry.studentId, 's-1');
      expect(entry.studentName, 'Jane Osei');
      expect(entry.admissionNumber, 'ADM002');
      expect(entry.marksObtained, 75);
      expect(entry.letterGrade, 'C');
      expect(entry.maxMarks, 100);
    });

    test('fromJson uses first_name/last_name fallback for name', () {
      final json = {
        'id': 's-2',
        'first_name': 'Kwame',
        'last_name': 'Asante',
      };

      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);

      expect(entry.studentId, 's-2');
      expect(entry.studentName, 'Kwame Asante');
    });

    test('fromJson auto-calculates letter grade when marks present but grade absent', () {
      final json = {
        'student_id': 's-3',
        'student_name': 'Test Student',
        'marks_obtained': 65,
      };

      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);

      expect(entry.marksObtained, 65);
      expect(entry.letterGrade, 'D');
    });

    test('fromJson defaults maxMarks to 100 when not provided', () {
      final json = {
        'student_id': 's-1',
        'student_name': 'Test',
      };

      final entry = GradeEntryModel.fromJson(json);

      expect(entry.maxMarks, 100);
    });
  });
}
