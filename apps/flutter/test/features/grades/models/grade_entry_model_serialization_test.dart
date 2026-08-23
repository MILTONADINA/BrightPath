import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/models/grade_entry_model.dart';

void main() {
  group('GradeEntryModel constructor', () {
    test('required fields are set correctly', () {
      final entry = GradeEntryModel(
        studentId: 'stu-1',
        studentName: 'Alice Mwangi',
        maxMarks: 100,
      );
      expect(entry.studentId, 'stu-1');
      expect(entry.studentName, 'Alice Mwangi');
      expect(entry.maxMarks, 100.0);
    });

    test('optional fields default to null or empty', () {
      final entry = GradeEntryModel(
        studentId: 'stu-2',
        studentName: 'Bob',
        maxMarks: 50,
      );
      expect(entry.admissionNumber, '');
      expect(entry.marksObtained, isNull);
      expect(entry.letterGrade, isNull);
      expect(entry.remarks, isNull);
    });

    test('can construct with all optional fields', () {
      final entry = GradeEntryModel(
        studentId: 'stu-3',
        studentName: 'Carol',
        admissionNumber: 'ADM-001',
        marksObtained: 75,
        maxMarks: 100,
        letterGrade: 'C',
        remarks: 'Good progress',
      );
      expect(entry.admissionNumber, 'ADM-001');
      expect(entry.marksObtained, 75.0);
      expect(entry.letterGrade, 'C');
      expect(entry.remarks, 'Good progress');
    });
  });

  group('GradeEntryModel.fromJson', () {
    test('parses student_id and student_name', () {
      final json = {
        'student_id': 'stu-4',
        'student_name': 'Dan Otieno',
        'marks_obtained': 80.0,
      };
      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);
      expect(entry.studentId, 'stu-4');
      expect(entry.studentName, 'Dan Otieno');
    });

    test('falls back to id key when student_id absent', () {
      final json = {'id': 'stu-5', 'name': 'Eve'};
      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);
      expect(entry.studentId, 'stu-5');
    });

    test('builds name from first_name + last_name when student_name absent',
        () {
      final json = {
        'student_id': 'stu-6',
        'first_name': 'Frank',
        'last_name': 'Kamau',
      };
      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);
      expect(entry.studentName, 'Frank Kamau');
    });

    test('does not invent letterGrade when the server omitted it', () {
      final json = {
        'student_id': 'stu-7',
        'student_name': 'Grace',
        'marks_obtained': 85,
      };
      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);
      expect(entry.letterGrade, isNull);
    });

    test('uses provided letter_grade when both marks and grade present', () {
      final json = {
        'student_id': 'stu-8',
        'student_name': 'Henry',
        'marks_obtained': 85,
        'letter_grade': 'A+',
      };
      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);
      expect(entry.letterGrade, 'A+');
    });

    test('parses admissionNumber from both key variants', () {
      final json1 = {
        'student_id': 's',
        'student_name': 'X',
        'admission_number': 'ADM-100',
      };
      expect(GradeEntryModel.fromJson(json1, maxMarks: 100).admissionNumber,
          'ADM-100',);

      final json2 = {
        'student_id': 's',
        'student_name': 'X',
        'admissionNumber': 'ADM-200',
      };
      expect(GradeEntryModel.fromJson(json2, maxMarks: 100).admissionNumber,
          'ADM-200',);
    });
  });

  group('GradeEntryModel.toJson', () {
    test('produces correct shape', () {
      final entry = GradeEntryModel(
        studentId: 'stu-10',
        studentName: 'Iris',
        maxMarks: 50,
        marksObtained: 40,
        letterGrade: 'B',
        remarks: 'Well done',
      );
      final json = entry.toJson();
      expect(json['student_id'], 'stu-10');
      expect(json['marks_obtained'], 40.0);
      expect(json['max_marks'], 50.0);
      expect(json['letter_grade'], 'B');
      expect(json['remarks'], 'Well done');
    });

    test('toJson includes null marks when not set', () {
      final entry = GradeEntryModel(
        studentId: 'stu-11',
        studentName: 'James',
        maxMarks: 100,
      );
      final json = entry.toJson();
      expect(json['marks_obtained'], isNull);
      expect(json['letter_grade'], isNull);
    });
  });

  group('GradeEntryModel.copyWith', () {
    test('returns new instance with updated field', () {
      final original = GradeEntryModel(
        studentId: 'stu-12',
        studentName: 'Karen',
        maxMarks: 100,
      );
      final copy = original.copyWith(studentName: 'Karen Wanjiku');
      expect(copy.studentId, 'stu-12');
      expect(copy.studentName, 'Karen Wanjiku');
    });

    test('does not mutate original', () {
      final original = GradeEntryModel(
        studentId: 'stu-13',
        studentName: 'Leo',
        maxMarks: 100,
        marksObtained: 70,
        letterGrade: 'C',
      );
      original.copyWith(marksObtained: 90, letterGrade: 'A');
      expect(original.marksObtained, 70.0);
      expect(original.letterGrade, 'C');
    });
  });

  group('GradeEntry typedef', () {
    test('GradeEntry resolves to GradeEntryModel', () {
      final entry = GradeEntry(
        studentId: 'stu-99',
        studentName: 'Typedef Test',
        maxMarks: 100,
      );
      // ignore: unnecessary_type_check
      expect(entry is GradeEntryModel, isTrue);
    });
  });
}
